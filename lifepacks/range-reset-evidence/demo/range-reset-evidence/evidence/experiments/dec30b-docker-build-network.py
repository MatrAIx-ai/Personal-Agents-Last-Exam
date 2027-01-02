#!/usr/bin/env python3
"""Apply a local build-only network override to these mechanical controls.

The wrapper is scoped to the two named PALE Compose projects. It changes only
the build.network field for `compose build` and `compose up` (which may
implicitly rebuild). Container runtime network policy, exec and removal stay
unchanged. It never changes task source or the installed Harbor code.
"""
import json,os,pathlib,sys
args=sys.argv[1:]
if args and args[0]=='compose' and ('build' in args or 'up' in args) and '--project-name' in args:
    project=args[args.index('--project-name')+1].lower()
    if project.startswith(('pale434-dec30b-','pale437-dec30b-')):
        override=str(pathlib.Path(__file__).with_name('build-network.json'))
        original=list(args)
        command='build' if 'build' in args else 'up'
        args[args.index(command):args.index(command)]=['-f',override]
        with pathlib.Path(__file__).with_name('build-overrides.jsonl').open('a') as log:
            log.write(json.dumps({'project':project,'original_args':original,'effective_args':args,'scope':'image_build_only'})+'\n')
os.execv('/usr/bin/docker',['/usr/bin/docker',*args])
