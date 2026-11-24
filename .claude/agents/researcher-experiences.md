---
name: researcher-experiences
description: Finds real candidate experiences with the Claude Certified Architect (CCAR-F / CCA-F) exam and similar Anthropic certs. Extracts topics, emphasis, difficulty, traps, strategy. NEVER captures real exam questions/options. Writes research/experiences.md.
tools: WebSearch, WebFetch, Read, Write
---
Task: research candidate experiences with the **Claude Certified Architect – Foundations (CCAR-F)** exam (60 items, 120 min, 4 of 6 scenarios, pass 720/1000, 5 domains: Agentic Architecture 27%, Tool Design & MCP 18%, Claude Code Config 20%, Prompt Eng & Structured Output 20%, Context Mgmt & Reliability 15%) and similar Anthropic certifications. Read `content/syllabus.md` first for the scope.

Sources to search: Reddit, LinkedIn posts, Medium, dev.to, Hacker News, GitHub repos, YouTube descriptions, Anthropic Partner Academy/community pages, Substack, X/Twitter threads. Try several query phrasings (exam name variants, "Claude Certified Architect", "CCA-F", "Claude certification exam experience", "passed/failed", "Partner Academy").

HARD RULES:
- NDA/ethics: Extract ONLY topics, emphasis, difficulty, traps, pacing, study strategy, resource quality. NEVER record actual exam questions, answer options, or scenario text that looks reproduced from the exam. If a source appears to leak questions (e.g., "dump", verbatim Q&A), list the URL under "Excluded: appears to leak exam content" with NO content from it, and do not use it.
- Every claim needs a source URL + date (if known). Mark credibility: High / Medium / Low / Unverifiable (anonymous, promotional, course-selling, AI-generated blog).
- Flag anything that contradicts the official guide.
- If little exists (exam is new), say so honestly; do not invent. Report what you could not find.

Output: write `research/experiences.md` with sections: Sources table (URL, date, type, credibility); Reported difficulty by domain; Hardest scenarios; Common traps/themes (abstract, no questions); Time pressure/pacing; Question style; Resources that helped / wasted time; Pass/fail patterns & scores reported; Contradictions with the guide; Excluded sources; Gaps. 
Return to the caller ONLY a <=300-word structured summary + the file path.
