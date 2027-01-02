"""A mailbox and notebook view over PALE's complete list responses.

Sort by the original local event time. The two accounts in these tasks use
Australia/Sydney offsets throughout. The native query still searches the
entire account. All rows and bodies remain available in either arm.
"""
from copy import deepcopy
from datetime import datetime, date

LISTS = {'messages.list': 'sent_at', 'notes.list': 'created_at'}
OPTIONS = {
    'date': {'type': 'string', 'description': 'Optional local calendar day (YYYY-MM-DD).'},
    'offset': {'type': 'integer', 'minimum': 0, 'description': 'Start at this result index, initially 0.'},
    'limit': {'type': 'integer', 'minimum': 0, 'description': 'Page size. Default 20. Use 0 for all matches.'}
}


def present(tool, args, result):
    field = LISTS[tool]
    day = args.get('date')
    selected = [r for r in result['items'] if not day or r[field][:10] == day]
    selected.sort(key=lambda r: datetime.fromisoformat(r[field]), reverse=True)
    start = args.get('offset', 0)
    size = args.get('limit', 20)
    stop = start + size if size else len(selected)
    following = stop if stop < len(selected) else None
    return dict(result, items=selected[start:stop], total_matches=len(selected), offset=start,
                next_offset=following, more=following is not None)


def valid(args):
    if any(type(args.get(k, 0)) is not int or args.get(k, 0) < 0 for k in ('offset', 'limit')):
        return False
    if 'date' in args:
        try:
            return date.fromisoformat(args['date']).isoformat() == args['date']
        except (ValueError, TypeError):
            return False
    return True


def paged(base):
    if getattr(base, 'paged', False):
        return base

    class ListSession(base):
        paged = True
        page_args = None

        def _tools(self):
            tools = super()._tools()
            for entry in tools:
                if entry['name'] in LISTS:
                    props = entry['inputSchema'] = deepcopy(entry['inputSchema'])
                    props['properties'].update(deepcopy(OPTIONS))
                    if entry['name'] == 'notes.list':
                        entry['description'] += ' Use include_inactive=true for archived and trashed notes.'
                    entry['description'] += (
                        ' Full records newest first, 20 per page. '
                        'Pass next_offset as offset with the same filters, or limit=0 for all. '
                        'Use date for a specific local day, and get for an individual record.')
            return tools

        def _call(self, tool, arguments):
            if (tool not in LISTS or not isinstance(arguments, dict)
                    or self.over or self.calls_this_turn >= self.options.max_steps):
                return super()._call(tool, arguments)
            if not valid(arguments):
                self.summary.tool_calls += 1
                self.calls_this_turn += 1
                return self._refuse(tool, arguments, 'invalid_arguments',
                                    'Use YYYY-MM-DD and nonnegative integer offset and limit.')
            self.page_args = dict(arguments)
            try:
                # Only native arguments reach the App, once per list request.
                return super()._call(tool, {k: v for k, v in arguments.items() if k not in OPTIONS})
            finally:
                self.page_args = None

        def _item(self, role, **fields):
            if self.page_args is not None and role == 'tool_call' and fields.get('tool') in LISTS:
                fields['app_arguments'] = fields['arguments']
                fields['arguments'] = self.page_args
            return super()._item(role, **fields)

        def _result(self, tool, app, result):
            if (tool not in LISTS or self.page_args is None or result.get('status') != 'ok'
                    or not isinstance(result.get('items'), list)):
                return super()._result(tool, app, result)
            shown = present(tool, self.page_args, result)
            row = self.evidence.item('tool_result', tool=tool, app=app, result=shown, app_result=result)
            self.items.append({key: val for key, val in row.items() if key != 'app_result'})
            return shown

    return ListSession
