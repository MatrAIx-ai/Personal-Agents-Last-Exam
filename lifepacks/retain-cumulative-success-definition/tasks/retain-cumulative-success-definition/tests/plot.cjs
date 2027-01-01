'use strict'
// Usage: node plot.cjs revision-report.json > chart.svg
function render(report) {
  const { chart, denominator, units } = report
  const scale = units === 'percent' ? 100 : denominator
  const series = [chart.confirmed, chart.upper]
  if (!['band','columns'].includes(chart.style) || !['cumulative','final-answer'].includes(chart.metric) ||
      !['percent','counts'].includes(units) || !Number.isInteger(denominator) || denominator < 1 ||
      !series.every(s => Array.isArray(s) && s.length === 3 && s.every(v => Number.isFinite(v) && v >= 0 && v <= scale)) ||
      chart.confirmed.some((v,i) => v > chart.upper[i])) throw Error('Invalid chart data')
  const y = v => 263 - v / scale * 190
  const x = i => 136 + 183*i
  const label = v => v + (units === 'percent' ? '%' : '')
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="326" viewBox="0 0 640 326">',
    '<rect width="640" height="326" fill="white"/><g font-family="Arial, sans-serif" font-size="15" fill="#1e3145">',
    '<text x="26" y="30" font-size="19" font-weight="bold">' + (chart.metric === 'cumulative' ? 'Cumulative success' : 'Final-answer accuracy') + ' · ' + denominator + ' tasks</text>',
    '<text x="344" y="30" fill="#006d77">● Confirmed</text><text x="463" y="30" fill="#a74417">○ Possible upper</text>']
  for (const v of [0, scale/2, scale]) svg.push('<path stroke="#dce1e7" d="M52 '+y(v)+'h555"/><text x="43" y="'+(y(v)+5)+'" text-anchor="end">'+label(v)+'</text>')
  const points = (s,offset) => s.map((v,i) => (x(i)+offset)+','+y(v))
  if (chart.style === 'band') svg.push('<polygon fill="#c0e5e2" points="'+points(series[0],0).concat(points(series[1],0).reverse()).join(' ')+'"/>')
  for (const [k,s] of series.entries()) {
    const color = ['#006d77','#b04d1b'][k]
    const offset = chart.style === 'band' ? 0 : k*48-24
    if (!offset) svg.push('<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+points(s,0).join(' ')+'"/>')
    s.forEach((v,i) => {
      const cx=x(i)+offset, cy=y(v)
      if (offset) svg.push('<rect x="'+(cx-18)+'" y="'+cy+'" width="36" height="'+(263-cy)+'" fill="'+color+'" opacity="0.82"/>')
      const ty = !offset && !k ? cy+23 : cy-12
      svg.push('<circle cx="'+cx+'" cy="'+cy+'" r="4" stroke="'+color+'" stroke-width="2" fill="'+(k?'white':color)+'"/><text text-anchor="middle" x="'+cx+'" y="'+ty+'" fill="'+color+'">'+label(v)+'</text>')
    })
  }
  ;['Draft','Revision 1','Revision 2'].forEach((label,i)=>svg.push('<text text-anchor="middle" x="'+x(i)+'" y="299">'+label+'</text>'))
  return svg.join('\n')+'\n</g></svg>'
}
module.exports = render
if (require.main === module) console.log(render(JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'))))
