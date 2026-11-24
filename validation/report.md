# Blind validation report
answered 307/307; missing 0
agreement with key (all): 307/307
official samples (control): 12/12
single: 260/260  multi: 47/47
difficulty 1/2/3: 38/38 / 168/168 / 101/101
flagged (any reason): 17; key-mismatch: 0; ambiguous: 0; multi-defensible: 14; unrealistic: 3

## Flagged items (id | reasons | key | validator | notes)
- D1-1.3-01 | multi-defensible | key ['A'] | val ['A'] | Task tool missing from allowedTools; stem states descriptions are specific.
- D2-2.1-04 | multi-defensible | key ['A', 'B'] | val ['A', 'B'] | Input format and boundary directly address both symptoms.
- D2-2.1-11 | multi-defensible | key ['D'] | val ['D'] | Description is the first step; hooks are partial.
- D2-2.3-06 | multi-defensible | key ['C', 'D'] | val ['C', 'D'] | Constrain tools and replace generic tool; B is weak prompt-based.
- D2-2.5-05 | multi-defensible | key ['A'] | val ['A'] | Edit for unique match; Write works but inferior.
- D3-3.3-04 | unrealistic-option | key ['D'] | val ['D'] | Path rules load on matching file access; others are false claims.
- D3-3.3-08 | unrealistic-option | key ['B'] | val ['B'] | Only paths is real frontmatter key; distractors invented.
- D3-3.6-01 | unrealistic-option | key ['A'] | val ['A'] | -p non-interactive; other flags are invented.
- D4-4.2-09 | multi-defensible | key ['D'] | val ['D'] | Examples likely contain symbols; fix root cause. Retry is symptomatic.
- D4-4.4-05 | multi-defensible | key ['A'] | val ['A'] | detected_pattern is syllabus feature; prompt-version option is weaker distractor.
- D4-4.4-07 | multi-defensible | key ['C', 'D'] | val ['C', 'D'] | Misplacement and format are retryable; E is source discrepancy, not retry-fixable.
- D4-4.6-06 | multi-defensible | key ['D'] | val ['D'] | Independent instance; A shares correlated systematic error so weaker.
- D5-5.1-04 | multi-defensible | key ['A'] | val ['A'] | Verbatim in case-facts block; B still passes through rewriting summarization.
- D5-5.3-01 | multi-defensible | key ['B'] | val ['B'] | Root cause is access failure masked as empty; C is downstream.
- D5-5.4-01 | multi-defensible | key ['B'] | val ['B'] | Subagent delegation addresses verbose output; CLAUDE.md move is partial.
- D5-5.5-06 | multi-defensible | key ['A'] | val ['A'] | Sampling with layout stratum; confidence tracking is unreliable since scores stay high.
- D5-5.6-01 | multi-defensible | key ['D'] | val ['D'] | Structured claim-source mappings; A is weaker prose fix.
