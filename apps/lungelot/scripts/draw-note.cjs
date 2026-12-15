#!/usr/bin/env node
'use strict';
// Draws the provider note of the medical-freeze example [§3 W2 provider note] with the package's PDF writer: a one-page
// PDF from an invented clinic, dedicated under CC0 1.0 with the rest of the synthetic data. It is never shipped as an
// asset; examples/connected.cjs seeds it into Mail as an attachment of a message from physio@clinic.example.
//   node apps/lungelot/scripts/draw-note.cjs [--out <file.pdf>]   (without --out: the file shape as JSON on stdout)
const fs = require('node:fs');
const pdf = require('../src/documents/pdf.cjs');

const FILENAME = 'physio-note-nadia-brennan.pdf';
const CLINIC = {name:'Kestrel Falls Physical Therapy', address:'220 Aspen Row, Kestrel Falls, CO 80000', phone:'555-0142', email:'physio@clinic.example'};

function note() {
  const blocks = [
    {type:'title', text:CLINIC.name},
    {type:'small', text:CLINIC.address + ' - ' + CLINIC.phone + ' - ' + CLINIC.email},
    {type:'rule'},
    {type:'heading', text:'Provider note for a membership freeze'},
    {type:'row', left:'Patient', right:'Nadia Brennan'},
    {type:'row', left:'Date', right:'November 19, 2026'},
    {type:'space', size:6},
    {type:'text', text:'Nadia Brennan is under my care for a sports injury. I advise her to pause gym training for one month, from ' +
      'December 5, 2026 to January 4, 2027, and to return to training gradually after that.'},
    {type:'text', text:'Please contact the clinic at the address above with any question about this note.'},
    {type:'space', size:12},
    {type:'text', text:'Jordan Ellery, DPT\nPhysical therapist, ' + CLINIC.name}
  ];
  return pdf.fileOf(FILENAME, 'application/pdf', pdf.render({title:'Provider note - Nadia Brennan', created:'2026-11-19T16:30:00-07:00', blocks}));
}

if (require.main === module) {
  const file = note(), at = process.argv.indexOf('--out');
  if (at > 0) {
    fs.writeFileSync(process.argv[at + 1], Buffer.from(file.base64, 'base64'));
    console.log(process.argv[at + 1] + ': ' + Buffer.from(file.base64, 'base64').length + ' bytes, sha256 ' + file.sha256);
  } else {
    console.log(JSON.stringify(file));
  }
}

module.exports = {note, FILENAME};
