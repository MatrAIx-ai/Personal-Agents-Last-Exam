"""One-session stdio MCP bridge for the private clinic evaluation.

Tool schemas are frozen from the matching Surface.specs. The evaluator, in a
separate process, handles every tool operation inside its existing Surface.
"""
import json
import os
import socket
import sys

TOOLS = [{'name': 'list_apps',
  'description': 'List the live MCP apps and their available tools.',
  'inputSchema': {'type': 'object',
                  'properties': {},
                  'required': [],
                  'additionalProperties': False}},
 {'name': 'describe',
  'description': 'Return the live MCP descriptor and input schema for one tool.',
  'inputSchema': {'type': 'object',
                  'properties': {'name': {'type': 'string',
                                          'description': 'Tool name, preferably app.tool.'}},
                  'required': ['name'],
                  'additionalProperties': False}},
 {'name': 'call',
  'description': 'Call one live MCP tool. Supply arguments directly or as a JSON file in the '
                 'isolated workspace.',
  'inputSchema': {'type': 'object',
                  'properties': {'name': {'type': 'string',
                                          'description': 'Tool name, preferably app.tool.'},
                                 'arguments': {'type': 'object'},
                                 'arguments_file': {'type': 'string',
                                                    'description': 'Relative JSON path under '
                                                                   '/tmp/work.'}},
                  'required': ['name'],
                  'additionalProperties': False}},
 {'name': 'workspace_exec',
  'description': 'Run a shell command only inside the networkless, mountless helper at /tmp/work.',
  'inputSchema': {'type': 'object',
                  'properties': {'command': {'type': 'string'},
                                 'timeout_seconds': {'type': 'integer',
                                                     'minimum': 1,
                                                     'maximum': 120}},
                  'required': ['command'],
                  'additionalProperties': False}},
 {'name': 'workspace_read',
  'description': 'Read bytes from a relative file in the isolated helper workspace.',
  'inputSchema': {'type': 'object',
                  'properties': {'path': {'type': 'string'},
                                 'offset': {'type': 'integer', 'minimum': 0},
                                 'max_bytes': {'type': 'integer', 'minimum': 1, 'maximum': 8388608},
                                 'encoding': {'type': 'string', 'enum': ['utf8', 'base64']}},
                  'required': ['path'],
                  'additionalProperties': False}},
 {'name': 'workspace_write',
  'description': 'Write UTF-8 text or base64 bytes to a relative file in the isolated helper '
                 'workspace.',
  'inputSchema': {'type': 'object',
                  'properties': {'path': {'type': 'string'},
                                 'text': {'type': 'string'},
                                 'base64': {'type': 'string'}},
                  'required': ['path'],
                  'additionalProperties': False}}]
NAMES = frozenset(tool['name'] for tool in TOOLS)
PROTOCOL_VERSIONS = ('2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05')
MAX_BYTES = 64 * 1024 * 1024


class RpcError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')


def error_result(text):
    return {'content': [{'type': 'text', 'text': text}], 'isError': True}


def controller_call(name, arguments):
    raw = encode({'name': name, 'arguments': arguments})
    if len(raw) > MAX_BYTES:
        return error_result('Tool request exceeds the transport limit.')
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
            connection.settimeout(180)
            connection.connect(os.environ['PALE_CANDIDATE_SOCKET'])
            connection.sendall(raw)
            with connection.makefile('rb') as stream:
                line = stream.readline(MAX_BYTES + 1)
        if not line.endswith(b'\n') or len(line) > MAX_BYTES:
            raise ValueError('incomplete response')
        result = json.loads(line)
        if not isinstance(result, dict) or not isinstance(result.get('text'), str):
            raise ValueError('invalid response')
        content = [{'type': 'text', 'text': result['text']}]
        if not result.get('error'):
            for image in result.get('images', []):
                mime, marker, payload = image['imageUrl'].partition(';base64,')
                if not marker or not mime.startswith('data:image/'):
                    raise ValueError('invalid image')
                content.append({'type': 'image', 'data': payload, 'mimeType': mime[len('data:'):]})
        return {'content': content, 'isError': bool(result.get('error', False))}
    except (OSError, KeyError, ValueError, TypeError):
        return error_result('Evaluation controller connection failed.')


def dispatch(method, params):
    if method == 'initialize':
        requested = params.get('protocolVersion')
        return {'protocolVersion': requested if requested in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0],
                'capabilities': {'tools': {}},
                'serverInfo': {'name': 'pale', 'version': '1.0.0'}}
    if method == 'ping':
        return {}
    if method == 'tools/list':
        return {'tools': TOOLS}
    if method == 'tools/call':
        name = params.get('name')
        args = params.get('arguments', {})
        if not isinstance(name, str) or name not in NAMES:
            raise RpcError(-32602, 'Unknown tool.')
        if not isinstance(args, dict):
            raise RpcError(-32602, 'Tool arguments must be an object.')
        return controller_call(name, args)
    raise RpcError(-32601, 'Method not found.')


def main():
    for raw in sys.stdin.buffer:
        request_id = None
        try:
            request = json.loads(raw)
            if not isinstance(request, dict) or request.get('jsonrpc') != '2.0':
                raise RpcError(-32600, 'Invalid JSON-RPC request.')
            if 'id' not in request:
                continue
            request_id = request['id']
            params = request.get('params', {})
            if not isinstance(params, dict):
                raise RpcError(-32602, 'Parameters must be an object.')
            result = dispatch(request.get('method'), params)
            response = {'jsonrpc': '2.0', 'id': request_id, 'result': result}
        except (json.JSONDecodeError, UnicodeDecodeError):
            response = {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32700, 'message': 'Parse error.'}}
        except RpcError as exc:
            response = {'jsonrpc': '2.0', 'id': request_id, 'error': {'code': exc.code, 'message': str(exc)}}
        sys.stdout.buffer.write(encode(response))
        sys.stdout.buffer.flush()


if __name__ == '__main__':
    main()
