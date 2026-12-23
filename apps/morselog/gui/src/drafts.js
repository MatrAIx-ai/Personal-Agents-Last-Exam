// Unsaved work of the recipe and meal editors, kept per address while the tab is open: opening another page and coming
// back, or the tab getting the focus again, loses nothing. Closing the tab with unsaved work asks first.
const drafts = new Map();
export const draftOf = address => drafts.get(address) || null;
export const keepDraft = (address, draft) => { drafts.set(address, draft); };
export const dropDraft = address => { drafts.delete(address); };
window.addEventListener('beforeunload', ev => { if (drafts.size) ev.preventDefault(); });
