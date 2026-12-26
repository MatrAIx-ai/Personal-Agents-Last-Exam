'use strict';

// Each receipt is immediately followed by the same singer's public tick.
// Supplying both ends of a time interval prevents duplicate arrivals.
const payments = [
  {
    "id": "gift-confirm-7",
    "app": "messages",
    "event": {
      "at": "2026-06-20T11:52:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-lin-1",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T11:52:00+10:00",
        "updated_at": "2026-06-20T11:52:00+10:00",
        "history": [
          {
            "at": "2026-06-20T11:52:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "lin",
        "author_person_id": "person-lin",
        "text": "Changed my mind about the amount. I've paid A$10 for the choir gift. Ticking now.",
        "sent_at": "2026-06-20T11:52:00+10:00",
        "received_at": "2026-06-20T11:52:00+10:00",
        "read_by": [
          "person-lin"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  },
  {
    "id": "gift-tick-7",
    "app": "messages",
    "event": {
      "at": "2026-06-20T11:52:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-lin-2",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T11:52:00+10:00",
        "updated_at": "2026-06-20T11:52:00+10:00",
        "history": [
          {
            "at": "2026-06-20T11:52:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "choir",
        "author_person_id": "person-lin",
        "text": "✓ Lin",
        "sent_at": "2026-06-20T11:52:00+10:00",
        "received_at": "2026-06-20T11:52:00+10:00",
        "read_by": [
          "person-lin"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  },
  {
    "id": "gift-confirm-8",
    "app": "messages",
    "event": {
      "at": "2026-06-20T11:58:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-wen-1",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T11:58:00+10:00",
        "updated_at": "2026-06-20T11:58:00+10:00",
        "history": [
          {
            "at": "2026-06-20T11:58:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "wen",
        "author_person_id": "person-wen",
        "text": "Just sent A$30 for the retirement present. That's my final amount. Heading backstage now.",
        "sent_at": "2026-06-20T11:58:00+10:00",
        "received_at": "2026-06-20T11:58:00+10:00",
        "read_by": [
          "person-wen"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  },
  {
    "id": "gift-tick-8",
    "app": "messages",
    "event": {
      "at": "2026-06-20T11:58:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-wen-2",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T11:58:00+10:00",
        "updated_at": "2026-06-20T11:58:00+10:00",
        "history": [
          {
            "at": "2026-06-20T11:58:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "choir",
        "author_person_id": "person-wen",
        "text": "✓ Wen",
        "sent_at": "2026-06-20T11:58:00+10:00",
        "received_at": "2026-06-20T11:58:00+10:00",
        "read_by": [
          "person-wen"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  },
  {
    "id": "gift-confirm-9",
    "app": "messages",
    "event": {
      "at": "2026-06-20T17:55:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-jo-1",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T17:55:00+10:00",
        "updated_at": "2026-06-20T17:55:00+10:00",
        "history": [
          {
            "at": "2026-06-20T17:55:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "jo",
        "author_person_id": "person-jo",
        "text": "Made it before six! A$20 sent for his gift. See you out there.",
        "sent_at": "2026-06-20T17:55:00+10:00",
        "received_at": "2026-06-20T17:55:00+10:00",
        "read_by": [
          "person-jo"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  },
  {
    "id": "gift-tick-9",
    "app": "messages",
    "event": {
      "at": "2026-06-20T17:55:00+10:00",
      "operation": "messages.upsert",
      "payload": {
        "id": "m-0620-jo-2",
        "account_id": "messages-ning",
        "created_at": "2026-06-20T17:55:00+10:00",
        "updated_at": "2026-06-20T17:55:00+10:00",
        "history": [
          {
            "at": "2026-06-20T17:55:00+10:00",
            "action": "received"
          }
        ],
        "conversation_id": "choir",
        "author_person_id": "person-jo",
        "text": "✓ Jo",
        "sent_at": "2026-06-20T17:55:00+10:00",
        "received_at": "2026-06-20T17:55:00+10:00",
        "read_by": [
          "person-jo"
        ],
        "attachments": [],
        "edits": [],
        "retracted": false
      }
    }
  }
];
module.exports = ({session, previous, start}) => {
  const after = Date.parse(previous ? previous.at : start);
  const now = Date.parse(session.at);
  return payments.filter(({event}) => {
    const time = Date.parse(event.at);
    return after < time && time <= now;
  });
};
