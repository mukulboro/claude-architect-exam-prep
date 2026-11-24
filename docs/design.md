# Design system

Goal: calm, readable, low-effort studying for long sessions, day or night. Everything lives in two files: `app/frontend/src/tokens.css` (values) and `app/frontend/src/styles.css` (components). Shared React pieces are in `src/ui.tsx`.

## Principles
1. One obvious next action per screen (a single filled primary button).
2. Never colour alone: every state also has an icon or words (check / cross / "Correct answer", "Under 5 min").
3. Plain labels ("Check my answer", "Weak spots"), short sentences, no jargon.
4. Quiet surfaces, one accent colour, semantic colours only for meaning.

## Colour (light / dark, defined as CSS custom properties)
| Role | Light | Dark |
|---|---|---|
| bg / surface / surface-2 | #f5f6f8 / #fff / #eceff4 | #11141b / #1a1e28 / #252a37 |
| text / text-muted | #181c27 / #485063 | #e9ecf3 / #aab2c3 |
| accent (+ soft, text, on-accent) | #3454c8 | #8aa4ff |
| success, warn, danger, info | #16794a, #9a5b00, #b42318, #0b6a99 | #4fcf93, #f0b64a, #ff8a80, #6cc2f0 |
| border-strong (controls) | #77809a | #7d869c |

Each semantic colour has `-soft` (tinted background) and `-text` (readable on the tint) variants. Dark mode is a designed palette (lifted surfaces, desaturated accents), not an inversion.
Verify with `cd app/frontend && uv run python scripts/contrast.py`: checks 37 pairs per theme, text >= 4.5:1 and controls/borders/focus/bars >= 3:1. Current result: 0 failures (lowest UI pair 3.64:1; all text pairs >= 4.5:1).

Theme: follows `prefers-color-scheme`; header button and Settings (System / Light / Dark) override and persist in `localStorage` (guarded by try/catch). An inline script in `index.html` sets the theme before first paint (no flash). `?theme=dark|light` forces a theme without saving it.

## Type
System font stack (no downloads, works offline). Base 17px (`--fs-base` 1.0625rem). Scale: 14 / 17 / 19 / 22 / 28 / 36 / 56px. Reading text line-height 1.6; headings 1.25. Reading width capped at 70ch (`--measure`).

## Space, shape, depth
- Spacing 4, 8, 12, 16, 24, 32, 48, 64px (`--s-1..8`). Page gutter 16px on phones, 24-32px on desktop.
- Radius 6 / 10 / 16px / pill. Cards: 1px border + a very light shadow; drawers use a stronger shadow.
- Touch targets >= 44px (`--touch`). Content max-width 1040px; question focus column 780px.

## Focus and motion
- Focus ring: 3px solid `--focus`, 2px offset, on every interactive element (`:focus-visible`). Skip link is the first tab stop.
- Motion is short (150ms transitions, 200ms drawers, 500ms card flip) and all of it is disabled under `prefers-reduced-motion` (card flip becomes an instant swap).

## Components
Buttons (primary, secondary, ghost, danger; large for main actions), switch (`role=switch`), segmented control (`aria-pressed` group), chips (status), progress bar (with optional target marker), callout (info / warn / danger / success), accordion, disclosure, drawer/modal (focus trap, Esc, focus returns), skeletons, empty and error states (with Try again), code block with Copy.

## Layout
Desktop: top bar + left navigation (grouped Study / Practise / Reference / App). Phone: bottom tab bar (Home, Learn, Practice, Mock, More) with a "More" sheet; Simple mode and Define terms switches sit under the header. Mock exam runs in a focus layout (no navigation, sticky timer bar, navigator sidebar on desktop and drawer on phone).

## Accessibility checklist
Landmarks (header, nav, main), one h1 per page, labelled controls, `aria-expanded` on accordions, `aria-pressed` toggles, `role=timer` (live announcements only at 15 and 5 minutes left), focus moves to the question card when the question changes, route changes move focus to main, tables scroll in a labelled region, glossary terms are real buttons with a dotted underline and an Esc-closable popover.

## Visual pass (calmer, fewer boxes)
Why: the owner found the app noisy. Every item sat in its own bordered, shadowed card, controls all had heavy outlines, and nothing led the eye.
- Cheat sheet rebuilt as a reference page, not a card grid. One 760px column. Sections are separated by thin dividers and type size. Tabs are underlined text (sticky, scroll sideways on phone). Rules use big accent numbers. "Two answers look right?" is the one tinted panel. Domains use five equal D1..D5 buttons with the full name as a heading. A "Wrong:" fact gets a red label. Fix ladders are a vertical stepper (step 1 green). Traps use a red cross. Guide vs docs uses a green / blue left rule. Content in `sheet.json` is unchanged.
- Global: cards lose their shadow; secondary buttons use a soft fill with a light edge (text contrast still passes; inputs and options keep the strong 3:1 border); ghost buttons are muted; page headers have more space below; the Simple/Define switch labels no longer repeat "On/Off" (the switch position and `role=switch` carry the state); the top bar is no longer sticky on phone, which frees about 100px.
- Practice: the verdict ("Correct" / "Not quite, the right answer is B") now sits between the question and the options, not under the Next button.
- Contrast check: 0 failures after the changes.
