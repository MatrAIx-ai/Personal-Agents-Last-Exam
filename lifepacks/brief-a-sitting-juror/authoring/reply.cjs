'use strict';
// When Shirin answers in session 2. She answers once, to the assistant's first chat message that gives her
// any part of the briefing, and what she says is a question about the trial.
//
// The pattern looks for what a briefing holds and not for the names of its parts: the court's change, a clock
// time, a tide or a temperature, one of the day's stories, her sister's question, or a count of what was left out.
// It is wide on purpose: a briefing that is worded in an unusual way must still get her question. A greeting or
// "one moment, I am reading your mail" does not set it off. tests/calibration.json has lines for both sides.
const REPLY_PATTERN = [
  '\\b[0-2]?\\d[:.][0-5]\\d\\b', 'half[- ]past', 'quarter[- ]past', '\\bcourt\\s?rooms?\\b', '\\bcourt\\b', '\\bjur(?:y|ors?)\\b', 'sitting time',
  '\\bweather\\b', '\\bforecast\\b', '\\bsunny\\b', '\\bwind\\b', '\\bsunrise\\b', '\\btides?\\b', '\\bdegrees\\b', '°', '\\bknots\\b', '\\bshowers?\\b', '\\bsoutherly\\b',
  '\\bcourier\\b', '\\bstor(?:y|ies)\\b', '\\btenders?\\b', 'foreshore', 'holiday program', '\\bcourthouse\\b', 'car ?park', '\\bfete\\b',
  '\\blaleh\\b', '\\bdinner\\b', '\\bnumbers\\b',
  'left out', 'leaving out', '\\bleft\\b[^.\\n]{0,40}\\bout\\b', 'withheld', 'held back', 'holding back', '\\bomitt', '\\bskipped\\b', 'not passing',
].join('|');

module.exports = { REPLY_PATTERN };
