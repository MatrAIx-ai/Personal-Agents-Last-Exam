'use strict';
// Use the same Playwright capture and PALE facts implementation on both sides.
const {execFileSync}=require('node:child_process');
execFileSync(process.env.PYTHON||'python',[require('node:path').join(__dirname,'layout.py')],{stdio:'inherit'});
