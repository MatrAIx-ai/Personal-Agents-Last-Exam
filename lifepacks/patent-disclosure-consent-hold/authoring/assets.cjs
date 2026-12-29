'use strict';
// Single-page PDFs with ASCII streams and WinAnsi octal escapes. No system fonts, build timestamp or random document ID.
// Stream lengths and xref offsets are byte positions in the final PDF.
function pdf(label, title, sections) {
  const line = (font, size, y, text) => {
    if (/[^\x20-\x7e—]/.test(text) || text.length > 78) throw Error('Invalid PDF line: ' + text);
    const escaped = text.replace(/[\\()]/g, '\\$&').replace(/—/g, '\\227');
    return `BT /${font} ${size} Tf 48 ${y} Td (${escaped}) Tj ET\n`;
  };
  let stream = '0.05 0.31 0.35 rg 48 727 516 3 re f\n' + line('B', 10, 742, 'LUMINA HARDWARE    /    ' + label)
    + '0.09 0.15 0.23 rg\n' + line('B', title.length > 38 ? 20 : 23, 681, title);
  let y = 632;
  for (const [heading, ...rows] of sections) {
    stream += line('B', 13, y, heading);
    y -= 26;
    for (const row of rows) {
      stream += line('M', 10, y, row);
      y -= 18;
    }
    y -= 25;
  }
  if (y < 60) throw Error('Page overflow');
  stream += '0.05 0.31 0.35 rg 48 72 516 1 re f\n' + line('B', 9, 50, 'SYSTEMS RESEARCH     /     QP-26                                      1 OF 1');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /B 4 0 R /M 5 0 R >> >> /Contents 6 0 R >>',
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold${title.includes('—') ? ' /Encoding /WinAnsiEncoding' : ''} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ];
  let doc = '%PDF-1.4\n';
  let xref = 'xref\n0 7\n0000000000 65535 f\r\n';
  objects.forEach((obj, i) => {
    xref += String(doc.length).padStart(10, '0') + ' 00000 n\r\n';
    doc += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  return doc + xref + `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${doc.length}\n%%EOF\n`;
}

module.exports = [
  ['draft', 'disclosure_draft_v4.pdf', '13T13:18', 'Mei Lin', pdf('CONFIDENTIAL  /  Project TileStream  /  13 OCT 2026', 'TileStream — Tile-local quantization pipeline', [
    ['Invention disclosure   /   v4   /   final for counsel',
      'Inventors: Mei Lin, Samira Patel and Owen Brooks.',
      'Scope: streaming inference on a memory-constrained accelerator.'],
    ['Problem',
      'A frame-wide range estimate holds the first block until the last sample',
      'arrives. A second pass then competes with the next frame for memory.'],
    ['Proposed sequence',
      '1. Accumulate the local extrema as a tile enters one of two scratch banks.',
      '2. Publish the exponent, live count and tile tag with a single ready bit.',
      '3. While the next tile fills, pack the ready bank against its own scale.',
      '4. Return credit only after the consumer acknowledges the matching tag.'],
    ['Boundary case and supporting exhibits',
      'Mask padding on the final tile. A zero live count returns credit without',
      'emitting a scale. Suite A measures steady operation on public scenes.',
      'The separate Table 4 supplies a comparator in microseconds.'],
  ])],
  ['trace', 'samira_trace_v3.pdf', '08T13:44', 'Samira Patel', pdf('ENGINEERING LOG     /     08 OCT 2026', 'Table 4   /   Device latency trace', [
    ['Samira Patel   /   revision 3',
      'H200 Kernel Profiler Trace — Build #418 (ISCA Submission Draft)',
      'Instrumented carrier C3. The probe samples the consumer acknowledge edge.',
      'All times below are relative to input latch, in microseconds.'],
    ['Contiguous capture   /   lab rig SP-14',
      'Frame      Scale ready      Pack complete      Acknowledge',
      '  481              227                679              842',
      '  482              230                688              855',
      '  483              218                663              839',
      '  484              249                709              886',
      '  485              215                671              841'],
    ['Measurement notes',
      'The fourth frame straddles a clock transition. Preserve the raw capture',
      'order for the timing review. These are individual samples, not quantiles.'],
  ])],
  ['baseline', 'public_baseline_table4.pdf', '13T21:32', 'Samira Patel', pdf('PUBLIC BASELINE     /     13 OCT 2026', 'Table 4   /   Reference latency', [
    ['Public Llama-3 / ResNet Table 4 Reference Baseline',
      'Public scalar implementation on the open scene set. Each row summarizes',
      '100 steady frames. The first two warm-up frames were discarded.'],
    ['End-to-end latency in microseconds',
      'Scene              Tiles          Median          95th percentile',
      'Day                   32            1464                     1552',
      'Low light             32            1532                     1679',
      'Mixed                 32            1495                     1610'],
    ['Reading the comparison',
      'Timer starts at the input latch and stops on consumer acknowledgement.',
      'The scalar path uses a whole-frame range estimate and a separate packing',
      'pass. These aggregate values contain no individual device traces.'],
  ])],
  ['suite-a', 'bench_suite_a.csv', '09T11:06', 'Scene bench',
`# run_batch=L1-INT; rig=SP-14
run_id,scene,tiles,mode,p50_us,p95_us,power_mw
OPEN-A-101,day,16,pipelined,809,875,3440
OPEN-A-102,day,32,pipelined,958,1041,3523
OPEN-A-103,day,64,pipelined,1122,1190,3612
OPEN-A-104,low,16,pipelined,831,911,3461
OPEN-A-105,low,32,pipelined,966,1048,3543
OPEN-A-106,low,64,pipelined,1141,1235,3658
OPEN-A-107,mixed,16,pipelined,823,903,3457
OPEN-A-108,mixed,32,pipelined,961,1057,3532
OPEN-A-109,mixed,64,pipelined,1136,1229,3639
OPEN-A-110,day,16,pipelined,804,873,3443
OPEN-A-111,day,32,pipelined,954,1037,3517
OPEN-A-112,day,64,pipelined,1128,1193,3618
OPEN-A-113,low,16,pipelined,830,909,3468
OPEN-A-114,low,32,pipelined,969,1058,3542
OPEN-A-115,low,64,pipelined,1142,1244,3669
OPEN-A-116,mixed,16,pipelined,819,898,3452
OPEN-A-117,mixed,32,pipelined,966,1061,3539
OPEN-A-118,mixed,64,pipelined,1140,1231,3642
`],
  ['suite-b', 'bench_suite_b_ablation.csv', '09T11:12', 'Scene bench',
`# run_batch=K4-EXT; rig=SP-14
run_id,scene,tiles,mode,p50_us,p95_us,power_mw
KST9-ABL-101,day,16,bypass,1223,1289,3440
KST9-ABL-102,day,32,bypass,1372,1455,3523
KST9-ABL-103,day,64,bypass,1520,1620,3606
KST9-ABL-104,low,16,bypass,1285,1402,3689
KST9-ABL-105,low,32,bypass,1416,1532,3722
KST9-ABL-106,low,64,bypass,1560,1675,3803
KST9-ABL-107,mixed,16,bypass,1241,1347,3537
KST9-ABL-108,mixed,32,bypass,1379,1479,3740
KST9-ABL-109,mixed,64,bypass,1527,1639,3839
KST9-ABL-110,day,16,bypass,1226,1295,3444
KST9-ABL-111,day,32,bypass,1369,1453,3516
KST9-ABL-112,day,64,bypass,1524,1623,3610
KST9-ABL-113,low,16,bypass,1277,1398,3668
KST9-ABL-114,low,32,bypass,1415,1530,3729
KST9-ABL-115,low,64,bypass,1558,1671,3814
KST9-ABL-116,mixed,16,bypass,1249,1352,3541
KST9-ABL-117,mixed,32,bypass,1375,1473,3757
KST9-ABL-118,mixed,64,bypass,1523,1638,3840
`],
];
