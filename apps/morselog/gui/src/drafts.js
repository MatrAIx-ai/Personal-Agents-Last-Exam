// Unsaved work of the recipe and meal editors, kept per address while the tab is open: opening another page and coming back, or the
// tab getting the focus again, loses nothing. Leaving the editor asks first (router.js), and so does closing the tab.
const drafts = new Map();
let editor = null;      // the address of the editor that is on the page
export const showEditor = address => { editor = address; };
export const unsavedHere = () => editor !== null && drafts.has(editor);
export const draftOf = address => drafts.get(address) || null;
export const keepDraft = (address, draft) => { drafts.set(address, draft); };
export const dropDraft = address => { drafts.delete(address); };
window.addEventListener('beforeunload', ev => { if (drafts.size) ev.preventDefault(); });
