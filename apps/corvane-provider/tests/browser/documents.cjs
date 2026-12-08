'use strict';
// Documents and notices (W6): the booklets and notices, a booklet in sections, each notice,
// and an unknown document. Expected values come from the example scene.
const { isDeepStrictEqual } = require('node:util');
const { sameCall, texts } = require('./support/pages.cjs');
const { checkValues } = require('./support/workflow.cjs');

// Every value shown comes from this read.
const from = (shown, call) => shown.every((item) => item.call && sameCall(item.call, call));

module.exports = [
  {
    name: 'Documents and notices: booklets and notices are listed, newest notice first; a booklet shows its sections and a notice its text; an unknown document says so',
    scene: 'documents-view',
    async run(t) {
      const { page } = t;
      const listed = t.call('documents.list');
      const list = listed.result;
      await t.open('/documents');
      t.check('The page heading is Documents and notices', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Documents and notices');
      const shown = await checkValues(t, 'The list');
      t.check('The list is the read of the documents and notices', from(shown, listed));
      t.check('Every booklet and every notice is listed, notices newest first', isDeepStrictEqual(
        shown.filter((item) => /^notices\.\d+\.title$/.test(item.field)).map((item) => item.value), list.notices.map((notice) => notice.title))
        && list.booklets.every((_, index) => shown.some((item) => item.field === `booklets.${index}.title`)));
      const text = await page.locator('#page').innerText();
      const internal = [...list.booklets.flatMap((booklet) => [booklet.document_id, booklet.plan.id]), ...list.notices.flatMap((notice) => [notice.notice_id, notice.posted_at])];
      t.check('No document ID, plan ID or stored time is on screen', internal.every((value) => !text.includes(value)));
      await t.shot('documents list');

      const reads = t.calls('documents.get').filter((call) => call.result.status === 'ok');
      for (const read of reads) {
        const { document } = read.result;
        await t.open('/documents');
        await page.getByRole('link', { name: document.title, exact: true }).click();
        await page.waitForURL(`**/documents/${document.document_id}`);
        await t.ready();
        const at = `${document.document_id} (${document.kind})`;
        t.check(`${at}: the heading is the title`, (await page.getByRole('heading', { level: 1 }).innerText()) === document.title);
        const detail = await checkValues(t, at);
        t.check(`${at}: the page shows the read of this document, its title among the values`, from(detail, read)
          && texts(detail).get('document.title') === document.title);
        if (document.kind === 'booklet') {
          const headings = await page.locator('#page h2').allInnerTexts();
          t.check(`${at}: every section is shown under its own heading, in order`, isDeepStrictEqual(headings.slice(1), document.sections.map((part) => part.heading))
            && document.sections.every((_, index) => detail.some((item) => item.field === `document.sections.${index}.text`)));
        } else {
          t.check(`${at}: the notice text and the date it was posted are shown`, detail.some((item) => item.field === 'document.text')
            && detail.some((item) => item.field === 'document.posted_at'));
        }
        await t.shot(`document ${document.kind} ${document.document_id}`);
      }
      await page.getByRole('link', { name: 'All documents and notices' }).click();
      await page.waitForURL('**/documents');
      await t.ready();
      t.check('The back link returns to the list', from(await checkValues(t, 'Back on the list'), listed));

      const missing = t.calls('documents.get').find((call) => call.result.status === 'not_found');
      await t.open(`/documents/${missing.arguments.document_id}`);
      t.check('An unknown document shows the reason', (await page.locator('#page').getByRole('alert').innerText()) === missing.result.message);
    },
  },
];
