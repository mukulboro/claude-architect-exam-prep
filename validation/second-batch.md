# Second batch: 70 gap-filling questions (added after the coverage audit)

Why: five independent auditors compared the guide's bullets, candidate reports and the existing bank. They found no wrong keys, but thin coverage in places (batch SLA arithmetic, CI mechanics, escalation edge cases, tool_choice traps, MCP resource vs tool, stop_reason beyond tool_use/end_turn). 77 harder questions were written to close the gaps.

Process and outcome
- Blind validation (validators saw only id/stem/options): 77/77 agreed with the keys, twice (before and after distractor rewrites). Flags: a few "second option is weaker but defensible" notes (kept on purpose as tie-breakers) and three distractors that assert a non-existent feature (intended wrong options).
- Length bias: the first draft had the correct option longest in 79% of single-answer items. Wrong options were enriched and the length rank of the correct option was spread (longest in 29%).
- Doc-grounded audit against the verified docs map: 68 supported, 7 risky, 2 unverified, 0 wrong. The 7 items whose keys depended on contested, unverified or forbidden facts were NOT shipped: D2-2.2-16, D2-2.5-09, D3-3.1-11, D3-3.1-14, D3-3.2-12, D3-3.4-11, D4-4.5-14. 70 shipped.
- 37 new flashcards were added (two others dropped for unverified claims).

Limits are unchanged: validators and writers are the same model family, so agreement shows the keys are unambiguous, not that they match the real exam.
