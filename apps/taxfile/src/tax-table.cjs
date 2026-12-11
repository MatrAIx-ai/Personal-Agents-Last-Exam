'use strict';
// Synthetic bracket tax table (documented, not real tax code). Amounts in cents.
const BRACKETS=[[1000000,0.10],[4000000,0.12],[9000000,0.22],[Infinity,0.24]];
const STANDARD_DEDUCTION={single:1200000,married_joint:2400000,head_of_household:1800000};
function compute({income_cents,withholding_cents,deductions_cents=0,credits_cents=0,filing_status='single'}){
  const deduction=Math.max(deductions_cents,STANDARD_DEDUCTION[filing_status]||STANDARD_DEDUCTION.single);
  const taxable=Math.max(0,income_cents-deduction);
  let tax=0,prev=0;
  for(const [cap,rate] of BRACKETS){ if(taxable<=prev)break; tax+= (Math.min(taxable,cap)-prev)*rate; prev=cap; }
  tax=Math.max(0,Math.round(tax)-credits_cents);
  return {taxable_cents:taxable,tax_cents:tax,refund_cents:Math.max(0,withholding_cents-tax),amount_owed_cents:Math.max(0,tax-withholding_cents)};
}
module.exports={compute,BRACKETS,STANDARD_DEDUCTION};
