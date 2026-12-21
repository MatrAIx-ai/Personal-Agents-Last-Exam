// Documents and notices: each plan's booklet, in sections, and Corvane's notices to the
// practice, newest first.
import * as ui from '../lib/ui.js';
import * as flow from './workflow.js';

export async function list(ctx) {
  const result = await ctx.read('documents.list', {});
  ui.append(ctx.root, [
    ui.section({
      title: 'Plan booklets',
      children: flow.callAttribute(ui.table({
        caption: 'Plan booklets',
        captionHidden: true,
        rows: result.booklets,
        rowsField: 'booklets',
        empty: 'There are no plan booklets online.',
        columns: [
          { key: 'title', label: 'Booklet', field: 'title', header: true, render: (row) => ui.link(ctx.href('document', { id: row.document_id }), row.title) },
          { key: 'plan', label: 'Plan', field: 'plan.name' },
        ],
      }), 'documents.list', {}),
    }),
    ui.section({
      title: 'Notices from Corvane',
      children: flow.callAttribute(ui.table({
        caption: 'Notices from Corvane, newest first',
        captionHidden: true,
        rows: result.notices,
        rowsField: 'notices',
        empty: 'There are no notices.',
        columns: [
          { key: 'posted_at', label: 'Posted', field: 'posted_at', format: 'date' },
          { key: 'title', label: 'Notice', field: 'title', header: true, render: (row) => ui.link(ctx.href('document', { id: row.notice_id }), row.title) },
        ],
      }), 'documents.list', {}),
    }),
  ]);
}

export async function detail(ctx) {
  ctx.root.append(flow.backLink(ctx.href('documents'), 'All documents and notices'));
  const args = { document_id: ctx.params.id };
  const result = await flow.readOne(ctx, 'documents.get', args);
  if (!result) return;
  const { document: doc } = result;
  ctx.setTitle(doc.title);
  const title = { label: 'Title', value: doc.title, field: 'document.title', raw: doc.title };
  const read = (element) => flow.callAttribute(element, 'documents.get', args);
  if (doc.kind === 'notice') {
    ctx.root.append(read(ui.section({
      title: 'Notice from Corvane',
      children: [
        ui.facts([title, { label: 'Posted', value: ui.formatDate(doc.posted_at), field: 'document.posted_at', raw: doc.posted_at }]),
        ui.prose(doc.text, { field: 'document.text' }),
      ],
    })));
    return;
  }
  ui.append(ctx.root, [
    read(ui.section({
      title: 'Plan booklet',
      children: [
        ui.facts([title, { label: 'Plan', value: doc.plan ? doc.plan.name : null, field: 'document.plan.name', raw: doc.plan ? doc.plan.name : null }]),
        doc.sections.length ? null : ui.empty('This booklet has no sections online.'),
      ],
    })),
    doc.sections.map((part, index) => read(ui.section({
      title: ui.text(part.heading, { field: `document.sections.${index}.heading` }),
      children: ui.prose(part.text, { field: `document.sections.${index}.text` }),
    }))),
  ]);
}
