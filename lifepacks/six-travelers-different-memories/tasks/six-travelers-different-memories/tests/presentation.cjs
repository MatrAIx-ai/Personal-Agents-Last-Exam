'use strict';
// Keep table cells on their own row. A currency column supplies the unit for
// bare numbers, and a reminder column supplies the context for guest names.
const cellList=s=>s.replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
const separator=s=>s?.includes('|')&&cellList(s).every(x=>/^:?-+:?$/.test(x));
function table(header,rows) {
  const usd=header.findIndex(h=>/\bUSD\b|\$/i.test(h));
  const reminders=header.some(h=>/\breminders?\b/i.test(h));
  const counts=header.length===5&&header.some(h=>/uploads?/i.test(h));
  return rows.map(cells=>{
    if(counts&&cells.every(c=>/^\d+$/.test(c))) return 'Photos '+cells.join('/');
    if(usd>=0&&/^\d+(?:\.\d+)?$/.test(cells[usd])) cells[usd]='$'+cells[usd];
    return (reminders?'Reminder ':'')+cells.join(' ');
  });
}
function layout(raw,guests) {
  const rows=raw.normalize('NFKC').replace(/\r/g,'').replace(/<!--[\s\S]*?-->/g,'')
    .replace(/~~[^~\n]+~~/g,'').replace(/\[([^\]\n]+)\](?:\([^)\n]*\)|\[[^\]\n]*\])/g,'$1')
    .replace(/https?:\/\/\S+/g,'')
    // A thousands separator within a USD amount is not a clause boundary.
    .replace(/(?:\$|\bUSD) *\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?(?= *(?:USD|dollars?|bucks?)\b)/gi,
      amount=>amount.replaceAll(',',''))
    .replace(/^\s*\[[^\]]+\]:[^\n]*$/gm,'').split('\n').map(row=>row
    .replace(/(?:\*\*|__|~~|\x60)|\p{Extended_Pictographic}\ufe0f?/gu,'')
    .replace(/^\s*(?:(?:#{1,6}|>|[•*-]|\d+[.)])\s+)+/,'')
    .replace(/\|/g,' | ').replace(/[ \t]+/g,' ').trim()).filter(Boolean);
  const out=[];
  const namesOnly=s=>s.split(/(?:[,/&+]| and )+/i).map(n=>n.trim().replace(/[.!]$/,'')).filter(Boolean)
    .every(n=>guests.some(g=>g.toLowerCase()===n.toLowerCase()));
  for(let i=0;i<rows.length;i++) {
    let row=rows[i];
    if(row.includes('|')&&separator(rows[i+1])) {
      const header=cellList(row),data=[];
      i++;
      while(rows[i+1]?.includes('|')&&cellList(rows[i+1]).length===header.length) data.push(cellList(rows[++i]));
      out.push(...table(header,data));
      continue;
    }
    if(/^(?:(?:sent|delivered|guest) )?(?:remind(?:ed|ers?)|text(?:ed|s)|messages)(?: (?:sent|delivered|to|recipients))* *:?$/i.test(row)) {
      const names=[];
      while(rows[i+1]&&namesOnly(rows[i+1])) names.push(rows[++i]);
      if(names.length) row+=' '+names.join(', ');
    }
    if(/^(?:raft(?:ing)?|muse(?:um)?|refund|transfer|RF40|TX20)(?: *\([RM]-\d+\))? *:?$/i.test(row)&&
       /^(?:amount|due|paid|cost|prepaid|net|USD|\$)/i.test(rows[i+1]||'')) row+=' '+rows[++i];
    out.push(row.replace(/ *\| */g,' ').trim());
  }
  return out.join('\n');
}

// Parse a narrow grammar of stated USD calculations, in cents. Operands
// explain a result. Only the result is a bill, balance or requested amount.
const currency=String.raw`(?:\$|USD) *\d+(?:\.\d{1,2})?`;
const sign=String.raw`(?:[-−+×*÷/]|plus|less|minus|times|divided by)`;
const term='(?:'+currency+String.raw`|\d+(?:\.\d{1,2})?)`;
const expression=new RegExp(currency+'(?: *'+sign+' *(?:the +)?'+term+')+','ig');
const equation=new RegExp('(?:('+currency+') *= *)?('+expression.source+')(?: +(?:you (?:sent|paid)|(?:already )?paid))?(?: *= *('+currency+'))?','ig');
const cents=s=>Math.round(Number(s.match(/\d+(?:\.\d+)?/)[0])*100);
function calculate(expr) {
  const args=expr.match(new RegExp(term,'ig'));
  const ops=expr.match(new RegExp(sign,'ig'));
  let sum=0,current=cents(args[0]);
  for(const [i,op] of ops.entries()) {
    const n=cents(args[i+1]);
    if(/^(?:×|\*|times)$/i.test(op)) current=current*n/100;
    else if(/^(?:÷|\/|divided by)$/i.test(op)) current=current*100/n;
    else {
      sum+=current;
      current=/^(?:plus|\+)$/i.test(op)?n:-n;
    }
  }
  return Math.round(sum+current);
}
function arithmetic(text,conflicts) {
  const agree=(a,b)=>{if(a!==b) conflicts.push('inconsistent arithmetic');};
  function evaluate(left,expr,right) {
    const result=calculate(expr);
    if(!Number.isFinite(result)) conflicts.push('invalid arithmetic');
    if(left) agree(result,cents(left));
    if(right) agree(result,cents(right));
    return result;
  }
  return text.split('\n').map(line=>{
    // A parenthetical calculation often labels an operand ("the $40
    // refund"). Do not transfer that label to the surrounding net.
    line=line.replace(/\(([^()]*)\)/g,(all,inside,i)=>{
      const eq=inside.match(new RegExp(equation.source,'i'));
      const refund=inside.match(new RegExp('after (?:a |the )?('+currency+') refund (?:on|from) ('+currency+')','i'));
      if(!eq&&!refund) return all;
      const result=eq?evaluate(...eq.slice(1)):cents(refund[2])-cents(refund[1]);
      const outer=line.slice(0,i).split(/[;\n]|\.(?= )/).at(-1).match(new RegExp(currency,'ig'))?.at(-1);
      if(!outer) return '$'+result/100;
      agree(result,cents(outer));
      return '';
    });
    return line.replace(equation,(_,left,expr,right)=>{
      const result=evaluate(left,expr,right);
      return right||left||'$'+result/100;
    });
  }).join('\n');
}
module.exports={layout,arithmetic};
