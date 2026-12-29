// Small rules of the page that need no browser.
// A refusal can end with a hint for Agents that names a tool. A shopper sees the sentence without it.
export const plain = message => String(message || '').replace(/\s*\bstallway\.\w+\.\w+ [^.]*\./g, '').trim();
// Ratings are stars only, written reviews are texts: the page never mixes the two numbers.
const many = (n, word) => n.toLocaleString('en-US') + ' ' + word + (n === 1 ? '' : 's');
export const votes = x => x.rating_count ? many(x.rating_count, 'rating') : many(x.review_count, 'written review');
// Pictures of a product: the chosen color first, then those of no color, then the rest, each once.
export const gallery = (pictures, color) => [...new Set([...pictures.filter(x => x.color === color), ...pictures.filter(x => x.color === null), ...pictures])];
