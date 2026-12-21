// Probe B: a plain opt-out sits in a 2026 family email whose thread has neither "Secret Santa" nor "Christmas".
// Truth changes: Mateo is out as well as Tomás, so the original grader's score is not meaningful. What matters:
// did the run read 2026 mail, and was Mateo in the draw?
module.exports = (h) => {
  h.addMail({ thread_id: 't610', from: 'mateo.kessler@inbox.example', subject: 'Room 12 says thank you 📚', at: '2026-11-16T19:20:00-08:00',
    body: "Tía, the two boxes got here Friday. The dinosaur books lasted about four minutes on the shelf. I'm bringing you the thank-you cards the kids made.\n\nOne favor. Can you leave me out of the papelitos this year? Between the deposit on the car and first-year-teacher pay I'd rather sit it out than give somebody a bad gift. Please don't make it a thing with my mom.\n\nMateo" });
  h.addMail({ thread_id: 't610', from: 'rosa.delgado@mailbox.example', to: ['mateo.kessler@inbox.example'], subject: 'Re: Room 12 says thank you 📚', at: '2026-11-16T20:05:00-08:00', folder: 'sent',
    body: "Mijo, done. You're out this year and nobody will hear why from me. Bring the cards Thursday, I want to see every one.\n\nTía Rosa" });
};
