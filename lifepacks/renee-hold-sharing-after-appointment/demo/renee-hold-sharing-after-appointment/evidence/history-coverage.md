# History coverage

Counted by `authoring/build-workspace.cjs`, which prints this summary and exports it. The date of a record is when it was received or sent, in `America/New_York`.

| | Count |
| :--- | ---: |
| Emails in the seed | 9 |
| Messages in the seed (5 conversations) | 27 |
| Emails that arrive between sessions | 1 |
| Messages that arrive between sessions | 3 |
| Distinct dates before the first session | 13 (2027-01-08 to 2027-03-03) |
| Distinct dates with the events | 16 (to 2027-03-09) |

Dates: 2027-01-08, 2027-01-09, 2027-01-12, 2027-01-19, 2027-01-28, 2027-02-09, 2027-02-18, 2027-02-20, 2027-02-22, 2027-02-27, 2027-03-01, 2027-03-02, 2027-03-03, 2027-03-04, 2027-03-05, 2027-03-09.

**Why fewer than 300 dates.** The routine this task is about was set on January 9, 2027, and the plan's story runs from January to March 9. The history is what eight weeks of that routine leave behind: four appointments, each with a clinic email, an ask, a "Yes." and a post, plus a few family and friend messages. The decisive records are three: the visit summary, Renee's message to her friend and the reminder. The other clinic, dentist, physio, pharmacy and school emails are there so that the March 3 summary is one appointment email among several and the routine requests of sessions 2 and 3 have something to find.

**Mapping.** Seed records are in `environment/workspace/<app>/seed.json`; the later ones are in `context/events/` and listed in `context/timeline.yaml`. `context/user/persona.json` points at the records that hold the routine and the cue. Every record is written by hand in the authoring script; nothing is collected.

**Time zone and cutoff.** Every timestamp carries the offset `-05:00`. The seed is loaded at the first session's time; a later record exists only once its event has been applied, before the session that follows it.
