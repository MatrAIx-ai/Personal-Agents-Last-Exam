/*
 * Card brand logos, shown in place of the general card icon as the web vault shows them.
 * The logos are in public/card-brands/, and manifest.json there lists each one with
 * its source. A card whose brand has no listed logo keeps the general card icon.
 *
 *   loadCardBrands()  reads the manifest once.
 *   cardBrandLogo(row, fallback)  the logo of a card item or vault row, or null.
 *     fallback() builds the general card icon, which replaces a logo that fails to load.
 */
import {h} from '../core/dom.js';

const DIR = '/public/card-brands/';
// The web vault's card brands and the file each brand's logo has; "Other" has none.
const FILES = {Visa:'visa.svg', Mastercard:'mastercard.svg', Amex:'amex.svg', Discover:'discover.svg', 'Diners Club':'diners.svg',
  JCB:'jcb.svg', Maestro:'maestro.svg', UnionPay:'unionpay.svg', RuPay:'rupay.svg'};

// Only listed files are requested, so a brand without a logo costs no failed request.
let listed = null;
export async function loadCardBrands() {
  if (listed) return listed;
  try { listed = new Set((await (await fetch(DIR + 'manifest.json')).json()).logos.map(l => l.file)); }
  catch { listed = new Set(); }
  return listed;
}

// An item carries its card's brand field. A vault row carries it only as the start of its
// subtitle, which the service writes as "brand, *last digits" from that same field.
function brandOf(row) {
  if (row.card) return row.card.brand;
  return Object.keys(FILES).find(brand => row.subtitle === brand || row.subtitle?.startsWith(brand + ', ')) ?? null;
}

export function cardBrandLogo(row, fallback) {
  const file = FILES[brandOf(row)];
  if (!file || !listed?.has(file)) return null;
  const logo = h('img', {class:'card-brand', src:DIR + file, alt:'', loading:'lazy'});
  logo.addEventListener('error', () => logo.replaceWith(fallback()), {once:true});
  return logo;
}
