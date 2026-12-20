#!/usr/bin/env python3
"""Decode a files.read or mail.attachment.get base64 payload to UTF-8 text.

Usage:
  python3 decode-base64.py --base64 <string>
  python3 decode-base64.py --file payload.b64
  python3 decode-base64.py   # reads base64 from stdin

This is the declared decoder for shell-capable adapters. The first runnable
local adapter also accepts Node `Buffer.from(base64, 'base64')`, and the
verbatim Notes "Sangam statement YYYY-MM" are a matching MCP-only fallback.
The CSV bytes are the same in all three paths. Statements are stored as
text/plain because the Files MIME list has no text/csv.
"""
from __future__ import annotations
import argparse, base64, sys

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--base64")
    p.add_argument("--file")
    args = p.parse_args()
    if args.base64 is not None:
        data = args.base64.encode("ascii")
    elif args.file:
        data = open(args.file, "rb").read().strip()
    else:
        data = sys.stdin.buffer.read().strip()
    sys.stdout.write(base64.b64decode(data).decode("utf-8"))

if __name__ == "__main__":
    main()
