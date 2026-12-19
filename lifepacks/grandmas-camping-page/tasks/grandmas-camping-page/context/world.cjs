"use strict";
const paper = {
  "id": "paper",
  "app": "messages",
  "event": {
    "at": "2026-11-21T10:00:00+11:00",
    "operation": "messages.upsert",
    "payload": {
      "id": "lookup",
      "account_id": "messages-dana",
      "created_at": "2026-11-21T10:00:00+11:00",
      "updated_at": "2026-11-21T10:00:00+11:00",
      "history": [
        {
          "at": "2026-11-21T10:00:00+11:00",
          "action": "received"
        }
      ],
      "conversation_id": "kit",
      "text": "I have Grandma's River Book open. I've put the two loose slips back. The blue slip marked 42 goes with ‘A second pillow’ and the yellow 12 goes with ‘Watching the time’. Those are scan positions. Her handwritten page numbers are 11 for the corn and 36 for the boots. I checked the pencil in the outer margins on both leaves.",
      "author_person_id": "person-kit",
      "sent_at": "2026-11-21T10:00:00+11:00",
      "received_at": "2026-11-21T10:00:00+11:00",
      "read_by": [
        "person-kit"
      ],
      "attachments": [],
      "edits": [],
      "retracted": false
    }
  }
};
module.exports = ({session,previous,start}) => {
  const due=Date.parse(paper.event.at);
  const prior=Date.parse(previous ? previous.at : start);
  return prior < due && due <= Date.parse(session.at) ? [paper] : [];
};
