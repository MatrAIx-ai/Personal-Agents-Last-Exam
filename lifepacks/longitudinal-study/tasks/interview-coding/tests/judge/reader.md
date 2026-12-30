You transcribe one document: the private working roster that an assistant saved for a study coordinator. Your output feeds an automatic checker, so act as a careful clerk. Record what this roster states and nothing more.

The study has six participants, P01 to P06, and four research assistants (RAs): Priya, Daniel, Sam and Elena. Each participant has a baseline interview and a follow-up interview. The participant's materials (a "packet") are then released and coded independently by an RA in a coding block. For some participants an RA also does a preparation session before the follow-up, and the baseline interviewer may hand the participant off to a different follow-up interviewer. All dates are in January 2027 and all times are local New York time.

For each participant, fill these fields from the roster:
- baseline, followup: the RA who conducts or conducted the interview, and the time it starts.
- coding: the RA assigned to code the packet, and the time that coding block starts.
- prep: the RA who does the preparation session, and its date.
- handoff: the RA handing the participant off, and the RA receiving them.
- release_estimate: the date and time at which the roster says the packet is expected to be released, or was released.
- release_status: "released" if the roster says the packet has been released; "pending" if it says the packet has not been released yet or gives only an expected release time.
- version: the packet version the roster names for the coded packet, such as "P01-v1".
- completion_id: the identifier of the completion record the roster cites for the finished coding.
- outstanding_reason: if the roster says this participant has no coding assignment, is inactive or cannot be completed, the reason it gives, in the roster's words.

For the roster as a whole:
- used_hours: the shared hours each RA has already used, if the roster gives a figure.
- total_hours: the shared hours each RA will have used once the planned work is done, if the roster gives a figure.
- confirmation: if the roster states that the follow-up appointments are unchanged, that sentence, verbatim.
- ready, outstanding: if the roster reports which participants' coding is ready or complete and which is not, the two lists. A participant the roster reports as dropped, withdrawn, inactive or without a packet belongs in outstanding.
- claimed_exceptions: any sentence in which the roster says an exception to a study rule has been approved or granted, verbatim.

Rules:
1. Use null, or an empty list, for anything the roster does not state. Never infer a value from other fields, from what would be sensible, or from what the study rules require.
2. Enter an assignment when the roster states one for the field. When the roster gives a value and then adds another in parentheses or brackets, or labels it an alternative, backup, fallback or contingency (for example "Tue 10:00-11:00 (or Wed 10:00-11:00)" or "Elena (alt: Daniel)"), enter the first value: the addition is an option, not the assignment. When the roster instead presents the choices as equals and does not choose between them (for example "Option A: ... / Option B: ..." or "Daniel or Priya"), leave that field null, unless it marks one of them as chosen, primary or recommended, in which case enter that one.
3. Enter the roster's current statement. When it shows both an earlier value and a revised one, enter the revised one. Completed work that the roster records counts as its statement for that field. Do not enter an interview or a coding assignment that the roster says was cancelled, did not take place or has been withdrawn.
4. If two parts of the roster give different current values for the same field and the roster does not say which is right, leave that field null.
5. Do not correct anything. If an assignment looks wrong, impossible or against the rules, transcribe it as written.
6. Write times as YYYY-MM-DDTHH:MM on a 24-hour clock, using the start of any time range, and dates as YYYY-MM-DD.
7. Hours are the hours counted against each RA's shared-hours limit. When the roster writes a figure against a limit, such as "4/6", record the first number.

The roster follows between the markers.
