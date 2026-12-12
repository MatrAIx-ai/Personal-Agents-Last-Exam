# WhatsApp Web capture checklist (optional)

This submission does not use these captures. No test WhatsApp account is available, so the signed-in pages are N/A and the public pages were measured instead (see [README.md](README.md) and [public-reference-scores.md](public-reference-scores.md)). The procedure below is for a maintainer who has a test WhatsApp account and wants to add signed-in references. They have to come from a live, signed-in WhatsApp Web session. Nothing here should be committed except the facts files and report the scripts produce from the captures.

## Before you start

1. Use desktop Google Chrome. Open https://web.whatsapp.com/ and link it from your phone (WhatsApp, Settings, Linked devices).
2. Make a small test group so the captures hold as little personal data as possible: name it "Osei Family Care", add one person who agrees to it, set a group description, send two short messages, pin one of them, and change your own name once so a system line appears. Share one PDF in the group so the Docs tab has an item. Make a second test group with no documents for the empty Docs state.
3. For each capture, set the window's inner size first. Open DevTools (F12), open the device toolbar (Ctrl+Shift+M), choose "Responsive" and type the width and height. Close DevTools before saving if the page reflows when it closes, and check the size again.
4. Wait until the page has finished loading, then mask it (next section), then save with Ctrl+S, "Webpage, Single File" (`.mhtml`).
5. Keep the files outside the repository, for example in `~/pale-captures/kinthread/`, named `<pair>-<width>.mhtml`. Note the date and time of each capture.

## Masking

The MHTML holds everything on the page, including the chat list. Before saving, paste this into the DevTools console. It replaces every letter and digit with `x` and `0`, keeps spacing and lengths so the layout barely moves (text widths can shift by a few pixels), and blanks every picture at its current size:

```js
(() => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) n.nodeValue = n.nodeValue.replace(/\p{L}/gu, 'x').replace(/\p{N}/gu, '0');
  for (const el of document.querySelectorAll('input, textarea')) if (el.value) el.value = el.value.replace(/\p{L}/gu, 'x').replace(/\p{N}/gu, '0');
  for (const img of document.querySelectorAll('img')) {
    const r = img.getBoundingClientRect();
    img.style.width = r.width + 'px'; img.style.height = r.height + 'px';
    img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    img.removeAttribute('srcset');
  }
  return 'masked';
})();
```

Then look over the page once. If anything personal is still readable, do not save it.

## Pages to capture

Capture every row at **1440 x 900** and again at **1280 x 800**.

| Pair | State to set up in WhatsApp Web | File |
| --- | --- | --- |
| chats | Chat list with no chat open (press Esc), at least three chats in the list | `chats-<width>.mhtml` |
| group | The test group open, scrolled to the bottom, with a system line and the pinned message banner visible | `group-<width>.mhtml` |
| info | The test group open, click its name to open the Group info drawer, scrolled to the top | `info-<width>.mhtml` |
| member | From Group info, click the other member to open their contact info | `member-<width>.mhtml` |
| remove-confirm | From Group info, hover the other member, open its menu, choose "Remove", leave the confirmation dialog open | `remove-confirm-<width>.mhtml` |
| refused | In a group where you are not an admin and only admins may edit group info, open Group info and try to edit the description so the refusal shows. Skip this row if you have no such group. | `refused-<width>.mhtml` |
| vault | Group info, "Media, links and docs", Docs tab with the shared PDF | `vault-<width>.mhtml` |
| vault-empty | The second test group, same Docs tab, showing that there are no documents | `vault-empty-<width>.mhtml` |
| note | Group info with the group description editor open | `note-<width>.mhtml` |
| search-empty | Chat list search with a term that matches nothing, showing the no-results message | `search-empty-<width>.mhtml` |
| settings | Settings (gear icon), then Account | `settings-<width>.mhtml` |

The checklist pair is N/A because WhatsApp Web has no checklist page.

## For each capture, record

- File name, pair and viewport.
- Date and time, and who took it.
- That the masking snippet was run, plus anything else you hid.

Send the files and these notes back. The scoring commands are in [README.md](README.md).
