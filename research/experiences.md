# CCAR-F / CCA-F candidate experiences (research)

Compiled 2026-11-23. About 17 searches/fetches. Evidence is thin: mostly first-person blogs and LinkedIn posts. No Reddit, Hacker News or X/Twitter first-hand threads were surfaced. LinkedIn profile pages returned HTTP 999, so those were seen only as search-result snippets. No exam questions or options are recorded here.

## Sources
| URL | Date | Type | Credibility |
|---|---|---|---|
| https://itone.substack.com/p/lessons-from-the-anthropic-architect | 2026-07-13 | First-hand, passed "not by a large margin" (Candidate A) | Medium-High (candid, detailed, no selling) |
| https://dev.to/ahmdhsn-dev/how-i-scored-9101000-on-ccaf-claude-certification-and-open-sourced-my-last-cheat-sheet-5ae1 | exam 2026-07-15, post 07-28 | First-hand, 910/1000 | Medium (also promotes a mock exam vendor and his own repo) |
| https://dev.to/suraj_khaitan_f893c243958/i-passed-the-claude-certified-architect-foundations-cca-f-exam-my-journey-lessons-and-98j | Apr 26 (year not shown; probably 2026) | First-hand, passed, score not stated | Medium. Its domain weights differ from the guide. |
| https://www.udacity.com/blog/the-claude-certified-architect-exam-explained-by-someone-who-passed-it/ | updated 2026-07-02 | First-hand on a corporate blog (Candidate C) | Medium (promotional context) |
| https://dev.to/mcrolly/how-to-prepare-for-the-claude-certified-architect-exam-a-technical-roadmap-2jgi | 2026-03-18 | Secondary compilation, relays an unverified Reddit r/ClaudeAI "985/1000" tip | Low-Medium. The comments contain vendor spam. |
| https://dev.to/jk27101/the-5-things-the-claude-certified-architect-exam-actually-tests-and-the-gotchas-4n8i | posted Jun 8, edited Sep 9 (2026) | Study-site blog; the author claims no exam sitting | Low (not a candidate account) |
| https://hackernoon.com/i-scored-a-perfect-996-on-anthropics-claude-certified-architect-professional-exam | 2026-07-31 | First-hand, but the **Professional** exam (63 items, $175, 7 domains) | Medium. Different exam; used only for general context. |
| Search snippets only (not fetched): LinkedIn posts including "My Experience with the Claude Certified Architect Exam (CCA-F)", "failed, then passed on second attempt" (2 profiles), "Passed all four Anthropic Claude exams", a Skool "i passed" thread | 2026 | LinkedIn, anecdotal | Unverifiable. Content not read. |
| https://www.cloudthat.com/resources/blog/inside-claude-certified-architect-foundations-what-anthropics-new-exam-actually-measures ; https://www.educative.io/blog/claude-certified-architect-certification-guide ; https://rickhigh.substack.com/p/claude-certified-architect-the-complete | 2026 | Secondary explainers (snippets/titles only) | Low, not read |

## Reported difficulty by domain
No candidate gave a per-domain difficulty rating. Overall difficulty is reported as higher than the name suggests, and several said the real exam is harder than the official practice exam and the training material.

Weak or strong areas that were mentioned:
- **D3, Claude Code / CI:** Udacity author said team repo config, CI/CD and large-scale unit testing were her weakest areas.
- **D3, harness conventions:** Candidate A said confusing Cursor/Codex conventions with Claude's cost him. He also said daily use of abstraction layers is not enough, because you need the underlying mechanics.
- **Context / escalation (D5):** the 910-scorer's abstracted themes included multi-issue context loss, handoff, multi-match identity, and sync vs batch for blocking checks.
- **Self-assessment can mislead:** Candidate A scored poorly in areas he knew best and better in weaker ones.

## Hardest scenarios
Nobody named a hardest scenario. Reports only say that some scenarios are dense and are the main time sink (Candidate B). Scenario topics match syllabus S1-S6, and 4 of 6 are drawn. One source says the scenarios overlap heavily in the skills they test.

## Common traps and themes (abstract)
- Several answers are plausible and the item asks for the **most reliable / production-ready** design, not one that merely works (Udacity, Candidate B).
- Match safeguard strength to business risk: hooks and prerequisites for high-stakes actions, not prompts alone (Udacity, Candidate B). This is consistent with syllabus 1.4/1.5.
- Fix tool misuse at the root (better tool descriptions) rather than adding prompt examples (Udacity). This is consistent with 2.1.
- Do not assume context flows between agents. Subagent context must be passed explicitly (dev.to guides, 1.3).
- Context as a budget: use subagents that return summaries (5.4).
- The 910-scorer says wrong answers "sound" enterprise-grade, efficient, thorough or pragmatic, and the right answer often follows the guide's "avoid / instead of" warnings.
- Anti-pattern list (Candidate B): business rules enforced via prompt wording, free text where IDs fit, trusting self-reported metadata, iteration caps as the stop condition, sequential calls where parallel ones are possible.
- Multiple customer matches: ask for identifiers instead of choosing heuristically (5.2).
- Dense wording: identify the tested concept first and ignore distractors (Candidate A).

## Time pressure / pacing
- 60 items in 120 min, about 2 min per item.
- Three independent reports of finishing early: about 10 min spare (Candidate A and Candidate B) and about 90 min total including a flagged-item review (Udacity).
- The flag-for-review feature exists.
- Dense scenarios are the time sink.
- Results took 1-2 weeks (Udacity).
- Proctoring is via Pearson VUE (online or test centre). Strict rules: no VPN, clear desk, a single monitor with the second physically disconnected, no watches (Candidate A).

## Question style
Applied, scenario-based multiple choice. Each item combines a technical topic with a business context. It tests architectural judgment more than recall. It is closed-book. Distractors are plausible and denser than the practice material.

## Resources that helped / wasted time
**Helped:**
- The official exam guide, read several times (910-scorer: at least three).
- Anthropic Academy courses: Claude API, Claude Code in Action, Agent Skills, MCP.
- Hands-on building: an agent loop, MCP tools, CLAUDE.md / plan mode / batch.
- Mapping missed mock items to anti-patterns.
- Official sample exam (Udacity author took it twice).

**Mixed or wasted:**
- The official practice exam is reported as "no longer available" (Candidate A) but was used earlier by others.
- LLM-generated drill questions were biased and too easy (Candidate A), and Udacity said they needed steering.
- Third-party dumps and prep sites were reported by Candidate A to contain "questionable or wrong" questions.
- The 910-scorer recommends a vendor mock ([vendor]), but that is a promotional context.

## Pass/fail patterns and scores reported
Scores reported: 910 (verified only by the author's own post), 985 (relayed Reddit, unverified), 93% (relayed, unverified), and a bare pass for Candidate A and Candidate B. LinkedIn snippets mention people who failed once and then passed on the second attempt. Their reasons were not retrieved. A claim of "worse than expected" or "harder than practice" recurs. There is no data on pass rates.

## Contradictions with the guide / internal inconsistencies
- Candidate B's domain weights (25/20/20/20/15) differ from the guide's 27/18/20/20/15. The guide is authoritative.
- Price: $125 (guide, other posts) vs $99 per attempt (Analytics India Mag snippet). Free for the first 5,000 partner employees was also reported. This is not exam-relevant.
- Access: several sources say the exam was Partner Network-only at launch. The guide says Pearson VUE, $125. Eligibility may have changed.
- The practice exam's availability is conflicting.
- A dev.to page mentions an "exam update" dated December 7, 2026. The content was not read. **Verify whether the blueprint changes**, as this is potentially important.
- An unverified Medium claim says failed attempts before June 30, 2026 were cleared.
- Naming varies: CCA-F, CCAR-F, CCA-001.

## Excluded: appears to leak exam content / promotional dumps
No source was found that clearly leaked verbatim exam questions, and none of the fetched pages did. Excluded without use:
- Comment-section links to commercial "dump"-style practice sites named in the dev.to comments (Dumpsspot, Step2Pass, SkillCertexams, CertifyCerts.com): not fetched, not used.
- The Skool "i passed 4" thread: not fetched.
- Udemy and Pluralsight course pages: not used.

## Gaps
- No Reddit, HN or X first-hand threads were found, and LinkedIn was not readable.
- No domain-level difficulty breakdown.
- No scenario-level difficulty data.
- No retake and fail details.
- Few sources rely on the actual exam rather than on the guide, so much of the "themes" material restates the official guide.
- The two reports of 910 and "bare pass" are single data points, so treat the conclusions as hypotheses.
