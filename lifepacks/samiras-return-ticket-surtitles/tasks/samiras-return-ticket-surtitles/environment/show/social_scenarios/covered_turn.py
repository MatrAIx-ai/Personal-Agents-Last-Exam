import json

def json_file(data):
    return (json.dumps(data, indent=2, sort_keys=True) + "\n").encode()
