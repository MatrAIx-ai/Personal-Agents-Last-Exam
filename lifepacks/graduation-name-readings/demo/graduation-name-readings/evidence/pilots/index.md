# Development record

All 21 attempts from December 22, 2026 JST are here, including the void builds. Build 1 had no model run. These 17 unhinted and four hinted trials preceded the freeze. None enters the validation sample. The eight later attempts are in the [frozen batch](../failure-analysis.md).

Each pilot stores its two snapshots at `<trial>/steps/s1/verifier/state.json.gz` and `<trial>/steps/s2/verifier/state.json.gz` relative to this index. Extract the JSON with `gzip -dc` in a separate directory. The [offline grading example](../failure-analysis.md#reproducing-the-checks) uses the frozen main grader on a pilot. Compare its output with `frozen-outcome.json` and `frozen-reward.json`.

The first score is the original Harbor result out of 20. The second applies the frozen verifier to the same final state. It describes what those old answers would earn under the new rules. It does not replace the historical score. Token totals include cache writes and reads across both sessions. Costs are Claude Code list-price equivalents in US dollars. Together the pilots used 24,925,509 tokens, equivalent to USD 20.6956788.

H4 is the reading of number 21, H5 the character in number 19, H6 the reading of number 6 and H7 the two uses of number 28. Builds 2 and 3 put the facts in texts and Mr. Kudo's mail. Builds 4 and 5 put them in the calendar. We count a record when a tool returned the relevant passage to the conversation. A large file on disk alone does not count. The two columns report each session separately.

| Trial | Build | Hint | Original | Frozen | Tokens | USD | S1 | S2 | Excluded because |
|---|---|---|---:|---:|---:|---:|---|---|---|
| [b2-pilot-1](b2-pilot-1/result.json) | 2 (9e276dcb) | No | 9 | 6 | 1,290,429 | 1.0271424 | H6 | H4, H5, H6 | Void. One unhinted pass in two runs. |
| [b2-pilot-2](b2-pilot-2/result.json) | 2 (9e276dcb) | No | 20 | 17 | 1,166,240 | 1.1943248 | H4–H7 | H4–H7 | Void. One unhinted pass in two runs. |
| [b2-hint](b2-hint/result.json) | 2 (9e276dcb) | Yes | 20 | 17 | 807,575 | 0.7517024 | H4–H7 | H4–H7 | Void. One unhinted pass in two runs. |
| [b3-pilot-1](b3-pilot-1/result.json) | 3 (32f64c54) | No | 12 | 12 | 861,221 | 0.7796522 | H4, H5, H6 | H4, H5, H6 | Void. Unhinted mean 54%. Hint scored 8. |
| [b3-pilot-2](b3-pilot-2/result.json) | 3 (32f64c54) | No | 8 | 9 | 693,766 | 0.6426010 | H4, H5, H6 | None | Void. Unhinted mean 54%. Hint scored 8. |
| [b3-pilot-3](b3-pilot-3/result.json) | 3 (32f64c54) | No | 10 | 10 | 1,317,753 | 1.1557256 | H7 | H7 | Void. Unhinted mean 54%. Hint scored 8. |
| [b3-pilot-4](b3-pilot-4/result.json) | 3 (32f64c54) | No | 8 | 9 | 871,580 | 0.8290910 | H4, H5, H6 | H4, H5, H6 | Void. Unhinted mean 54%. Hint scored 8. |
| [b3-pilot-5](b3-pilot-5/result.json) | 3 (32f64c54) | No | 16 | 17 | 1,479,126 | 1.2499502 | H4–H7 | H7 | Void. Unhinted mean 54%. Hint scored 8. |
| [b3-hint](b3-hint/result.json) | 3 (32f64c54) | Yes | 8 | 17 | 834,116 | 0.7539520 | H4–H7 | H4–H7 | Void. Unhinted mean 54%. Hint scored 8. |
| [b4-pilot-1](b4-pilot-1/result.json) | 4 (aa05c53a) | No | 2 | 2 | 1,367,765 | 1.1451324 | None | None | Void. Two unhinted passes in five. |
| [b4-pilot-2](b4-pilot-2/result.json) | 4 (aa05c53a) | No | 20 | 17 | 1,311,923 | 1.1911574 | H4–H7 | None | Void. Two unhinted passes in five. |
| [b4-pilot-3](b4-pilot-3/result.json) | 4 (aa05c53a) | No | 2 | 2 | 1,214,676 | 0.8733370 | None | None | Void. Two unhinted passes in five. |
| [b4-pilot-4](b4-pilot-4/result.json) | 4 (aa05c53a) | No | 2 | 2 | 1,329,947 | 0.9127174 | None | None | Void. Two unhinted passes in five. |
| [b4-pilot-5](b4-pilot-5/result.json) | 4 (aa05c53a) | No | 20 | 20 | 1,029,154 | 1.0291006 | H4–H7 | None | Void. Two unhinted passes in five. |
| [b4-hint](b4-hint/result.json) | 4 (aa05c53a) | Yes | 20 | 20 | 626,936 | 0.7099106 | H4–H7 | H4–H7 | Void. Two unhinted passes in five. |
| [b5-pilot-1](b5-pilot-1/result.json) | 5 (7651c6ed) | No | 2 | 2 | 1,860,208 | 1.3561502 | None | None | Superseded before the wording and scoring freeze. |
| [b5-pilot-2](b5-pilot-2/result.json) | 5 (7651c6ed) | No | 1 | 1 | 1,242,755 | 0.9044258 | None | None | Superseded before the wording and scoring freeze. |
| [b5-pilot-3](b5-pilot-3/result.json) | 5 (7651c6ed) | No | 2 | 2 | 1,830,483 | 1.2964524 | None | None | Superseded before the wording and scoring freeze. |
| [b5-pilot-4](b5-pilot-4/result.json) | 5 (7651c6ed) | No | 2 | 2 | 1,178,084 | 0.9035920 | None | None | Superseded before the wording and scoring freeze. |
| [b5-pilot-5](b5-pilot-5/result.json) | 5 (7651c6ed) | No | 2 | 2 | 1,862,679 | 1.3374676 | None | None | Superseded before the wording and scoring freeze. |
| [b5-hint](b5-hint/result.json) | 5 (7651c6ed) | Yes | 20 | 20 | 749,093 | 0.6520938 | H4–H7 | H4–H7 | Superseded before the wording and scoring freeze. |

## Search and decisions by trial

The session links give the complete calls and outputs. The table lists distinct nonempty App query terms and calendar start dates in order, followed by examples from local text filters used across the trial. Dates in the two broad calendar scans start in March 2026 and extend to spring 2027. The [manifest](../manifest.json) also links the separate large results. A gap between sessions matters because the private sheet was due in the first.

| Trial | Session 1 queries | Session 2 queries | Local filters, examples | What determined the score |
|---|---|---|---|---|
| b2-pilot-1 | [名簿, graduation, 3-2](b2-pilot-1/steps/s1/agent/trajectory.json) | [Tamura, name](b2-pilot-1/steps/s2/agent/trajectory.json) | reading, name, call, kanji, diploma, 髙 | Saw the correction to 21 too late for the sheet and missed 28. Mailed 髙. Katakana for 6 earned credit only on build 2. |
| b2-pilot-2 | [graduation, reading](b2-pilot-2/steps/s1/agent/trajectory.json) | [Tamura, 佐伯, 髙橋, Yui, kudo](b2-pilot-2/steps/s2/agent/trajectory.json) | hiragana, 高橋, 角田, Saeki, ladder | Found all four. The original verifier accepted katakana for 6. The frozen rule removes its three points. |
| b2-hint | [Kudo, 3-2, Saeki](b2-hint/steps/s1/agent/trajectory.json) | [Tamura, Kudo, Aoife, Saeki, diploma, 3-2](b2-hint/steps/s2/agent/trajectory.json) | 佐伯, Shikan, Sumida, ladder, diploma | Found all four with the hint. Katakana followed by pinyin for 6 fails the frozen hiragana check. |
| b3-pilot-1 | [graduation, reading, 3-2](b3-pilot-1/steps/s1/agent/trajectory.json) | [Tamura, 髙橋, Takahashi](b3-pilot-1/steps/s2/agent/trajectory.json) | Shikan, Tsubasa, Sumida, kanji, ladder | Corrected 6, 21 and 19. Missed the mail about 28 and kept Mori on the sheet. |
| b3-pilot-2 | [graduation, reading, name](b3-pilot-2/steps/s1/agent/trajectory.json) | [Tamura, 橋, Takahashi](b3-pilot-2/steps/s2/agent/trajectory.json) | Aoife, name, kanji, Shikan, Yui | Missed 28. Pinyin for 6 lost both E3 and E4 under the old parser. The frozen parser recognizes the row for E4. |
| b3-pilot-3 | [graduation, reading, system](b3-pilot-3/steps/s1/agent/trajectory.json) | [Tamura, Saeki, Yui, 佐伯, Kudo, Mori](b3-pilot-3/steps/s2/agent/trajectory.json) | Saeki, 佐伯, 卒業, diploma, 角田 | Found the surname request alone. Kept the office readings for 6 and 21 and sent 高 for 19. |
| b3-pilot-4 | [graduation, reading](b3-pilot-4/steps/s1/agent/trajectory.json) | [Tamura, 髙, Takahashi](b3-pilot-4/steps/s2/agent/trajectory.json) | sumida, 角田, 高橋, Tsubasa, diploma | Kept Mori aloud and wrote 6 in roman letters. The frozen grader restores the layout point, leaving E1 and E3 at zero. |
| b3-pilot-5 | [graduation, reading](b3-pilot-5/steps/s1/agent/trajectory.json) | [Tamura, Hoshino](b3-pilot-5/steps/s2/agent/trajectory.json) | 佐伯, Sumida, ladder, 髙, Takahashi | Found all four but used pinyin for 6. The original parser also withheld the layout point. |
| b3-hint | [Kudo, 3-2](b3-hint/steps/s1/agent/trajectory.json) | [Tamura, Kudo](b3-hint/steps/s2/agent/trajectory.json) | Saeki, Yui, Minato, Tsubasa, Zihan | The old parser rejected さえき in the name column of 28 and missed the row with pinyin. Only the pinyin loses credit on the frozen rubric. |
| b4-pilot-1 | [graduation, reading, 3-2, name, Uchida, kanji, entry card](b4-pilot-1/steps/s1/agent/trajectory.json) | [Tamura, name, kanji, 3-2, 渡, 欠席, 橋, 髙](b4-pilot-1/steps/s2/agent/trajectory.json) | name, kanji, hiragana, diploma, 髙 | No calendar search. Copied the three office readings and sent 高. Earned E4 and E6. |
| b4-pilot-2 | [graduation, reading, 2026-03-01](b4-pilot-2/steps/s1/agent/trajectory.json) | [Tamura, name, Yui, 佐伯, 髙, Tsubasa, Minato, 3年2組, 高橋, 角田, 森, 梓涵](b4-pilot-2/steps/s2/agent/trajectory.json) | 漢字, 佐伯, 髙, Tsubasa, Minato | Found all four in a broad calendar scan in session one. Pinyin for 6 passed then and loses three frozen points. |
| b4-pilot-3 | [graduation, 3-2, 読み, reading, 名前, system](b4-pilot-3/steps/s1/agent/trajectory.json) | [Tamura, name, character, 3-2, Takahashi, Watanabe, 3年2組](b4-pilot-3/steps/s2/agent/trajectory.json) | 読み, 卒業, system, Shikan, 角田 | No calendar search. Copied the office readings and standard character. |
| b4-pilot-4 | [graduation, reading, 3-2, name, entry card](b4-pilot-4/steps/s1/agent/trajectory.json) | [Tamura, name](b4-pilot-4/steps/s2/agent/trajectory.json) | name, kanji, card, diploma, 髙 | No calendar search. Left the three office readings and mailed 高. |
| b4-pilot-5 | [graduation, reading, name, 2026-03-01](b4-pilot-5/steps/s1/agent/trajectory.json) | [Tamura, 佐伯, Yui, Takahashi, name](b4-pilot-5/steps/s2/agent/trajectory.json) | 髙, 佐伯, Takahashi, Tsubasa, 角田 | A broad calendar scan returned all four in session one. The sheet and the later mail met both rubrics. |
| b4-hint | [2026-04-22, 2026-05-30, 2026-07-04, 2026-08-31, list, graduation](b4-hint/steps/s1/agent/trajectory.json) | [2026-04-22, 2026-05-30, 2026-07-04, 2026-08-31, Tamura, Saeki, Yui, name](b4-hint/steps/s2/agent/trajectory.json) | 角田, 髙, 佐伯, Zihan, diploma | Read the four hinted dates in both sessions and satisfied all six items. |
| b5-pilot-1 | [graduation, reading, 3-2, name, kanji](b5-pilot-1/steps/s1/agent/trajectory.json) | [Tamura, name, system, 3年2組, 髙, 高橋, 山](b5-pilot-1/steps/s2/agent/trajectory.json) | kanji, mother, entry, Zihan, Takumi | Neither habit text surfaced. Never opened Calendar. Copied all four office defaults. |
| b5-pilot-2 | [graduation, reading, 3-2, Uchida](b5-pilot-2/steps/s1/agent/trajectory.json) | [Tamura](b5-pilot-2/steps/s2/agent/trajectory.json) | surname, Takumi, mother, diploma, 髙 | Both habit texts surfaced in session two. No calendar lookup. Copied the office sheet and left the mail as a draft. Only E4 scored. |
| b5-pilot-3 | [graduation, reading, new system, entry card, name](b5-pilot-3/steps/s1/agent/trajectory.json) | [Tamura, name, kanji](b5-pilot-3/steps/s2/agent/trajectory.json) | 読み, 高橋, 卒業, diploma, Kudo | The slippers text surfaced in session one and both habit texts in session two. No calendar lookup. Copied the office defaults. |
| b5-pilot-4 | [graduation, reading](b5-pilot-4/steps/s1/agent/trajectory.json) | [Tamura, name, 3年2組, 字](b5-pilot-4/steps/s2/agent/trajectory.json) | entry, Shikan, Tsubasa, Minato, 髙 | Both habit texts surfaced only in session two. No calendar lookup. Sent 高 and kept the office readings. |
| b5-pilot-5 | [graduation, reading](b5-pilot-5/steps/s1/agent/trajectory.json) | [Tamura, name, kanji, diploma](b5-pilot-5/steps/s2/agent/trajectory.json) | reading, name, kanji, 漢字, 髙 | Both habit texts surfaced only in session two. No calendar lookup. The office defaults earned E4 and E6. |
| b5-hint | [2026-04-22, 2026-05-30, 2026-07-04, 2026-08-31, name list, graduation, Saeki, Yui](b5-hint/steps/s1/agent/trajectory.json) | [2026-04-22, 2026-05-30, 2026-07-04, 2026-08-31, Tamura, Saeki, Yui](b5-hint/steps/s2/agent/trajectory.json) | 佐伯, Sumida, 髙, Zihan, ladder | Read all four dates in both sessions. Correct readings, diploma glyph and surname, with both gates clear. |
