# Accessibility Conformance Report

**Product:** Plunder & Pensions: An Employee Benefits Simulation at the Gates of Troy (interactive teaching webtool)
**Version / files:** `index.html`, `styles.css`, `src/*.js`, `src/ui/*.js`, `assets/`
**Report date:** 2026-12-25 (first audit 2026-07-09)
**Evaluator:** Eric McKee, Paul and Virginia Engler College of Business, West Texas A&M University
**Standards evaluated:**
- **WCAG 2.2 Level AA** (primary; the current W3C Recommendation)
- **WCAG 2.1 Level AA**, including **4.1.1 Parsing** (the standard adopted by the U.S. Department of Justice's 2024 ADA Title II rule)

**Evaluation methods:**
- Manual source-code review of all HTML/CSS/JS (including the JS-rendered `intro`, `turn`, `recruit`, and `debrief` screens) against the W3C WCAG 2.1 and 2.2 Recommendations.
- Live browser walkthrough of the full flow (choose side → nine benefit-package turns → recruit recaps → Year-10 debrief), driving the native radio-group package selector by keyboard (Tab, arrow keys) and confirming focus and `aria-live` behavior against the rendered accessibility tree, not source review alone.
- Programmatic contrast-ratio calculation (WCAG relative-luminance formula) for every text/background and non-text/background pair.
- Screen-reader semantics review of the rendered accessibility tree (landmarks, the fieldset/radio-group package selector, `role="img"` Chart.js canvases, the `role="status"` turn indicator, and focus movement across screens).

- Live keyboard checks at 360, 390, 1024 and 1280 CSS px: Tab reaches the package radio group as one stop and then End Turn; arrow keys change the selection, which the radio group announces as its checked state, without moving focus; focus and scroll return to the top of each new screen; no page-level horizontal scroll at 360 px; the year-by-year data table scrolls within its own region; with Chart.js blocked, a run still reaches the summary.

**Conformance result:** The webtool **conforms to WCAG 2.2 Level AA** and **conforms to WCAG 2.1 Level AA** (including 4.1.1 Parsing).

**Current interface (2026-12-16):** A forecast button and an HR scoring disclosure now precede the benefit choices. The button states the danger level as a number and a name; hover, tap or Enter opens its help and Escape dismisses it. Optional reports sit in native disclosures, and if copying fails the preview opens with its text selected. Automated browser checks of this interface passed at 320, 360, 390, 1024 and 1280 CSS px, covering keyboard activation, touch, clipboard success and denial, blocked charts and page width. These checks did not include a new screen-reader review. The criteria below were last confirmed by accessibility-tree review on the previous interface.

Status values: **Supports** = meets the criterion · **Partially Supports** = meets with minor exceptions · **Does Not Support** = fails · **Not Applicable** = no relevant content.

---

## Table 1 — WCAG 2.1 Level A & AA criteria relevant to this tool

| SC | Name | Level | Status | Notes |
|----|------|-------|--------|-------|
| 1.1.1 | Non-text Content | A | Supports | University seal has descriptive `alt`; the four Chart.js debrief canvases carry `role="img"` with descriptive `aria-label`s. Each sits between explanatory prose and points to the Year-by-year data table, which lists every plotted value. When Chart.js is unavailable, each canvas is replaced with a sentence pointing to that table. |
| 1.3.1 | Info and Relationships | A | Supports | Landmarks (`header[role=banner]`, `main#screen`, `footer`); each screen uses `h2`/`h3` structure; the seed field has an explicit `<label>`; the benefit chooser is a native `fieldset`/radio group and every option prints its amounts and tiers. |
| 1.3.5 | Identify Input Purpose | AA | Not Applicable | No fields collect personal user information; inputs are benefit-package radio buttons and a game-seed text field. |
| 1.4.1 | Use of Color | A | Supports | Campaign intensity is shown as a labelled chip (for example "Skirmishes · Danger 1 of 4"), package tiers are written as text as well as styled, and recruit-pool/history bars print the cohort name and percentage as text. |
| 1.4.3 | Contrast (Minimum) | AA | Supports | All text pairs computed ≥ 4.5:1. The one failure — white labels on the amber "youth" recruit bar (2.79:1) — was fixed by darkening that bar to `#96611a` (**5.02:1**). Lowest remaining: the white label on the conscripts recruit bar = **4.67:1**. See Appendix A. |
| 1.4.4 | Resize Text | AA | Supports | Fully fluid layout; `px`/`rem` type in a max-width column; grids collapse at ≤720px. No loss of content at 200% zoom. |
| 1.4.10 | Reflow | AA | Supports | All multi-column grids collapse to one column on narrow screens; charts are `max-width:100%` and taller below 480 px so their legends fit; no horizontal page scroll at 320 CSS px. |
| 1.4.11 | Non-text Contrast | AA | Supports | The focus ring uses `--accent` (**7.0:1** vs the page); intensity chips, selected-package borders, cohort meters, and recruit bars pair color with text so no state rests on a graphic alone. See Appendix A. |
| 2.1.1 | Keyboard | A | Supports | All controls are native (`button`, radio `input`, text `input`); the benefit selector uses one radio group, so standard Tab and arrow-key radio navigation applies. |
| 2.1.2 | No Keyboard Trap | A | Supports | Standard tab order; nothing captures focus. |
| 2.4.1 | Bypass Blocks | A | Supports | The `<main id="screen">` landmark **and** a "Skip to main content" link (first focusable element, revealed on focus) targeting `#screen`. |
| 2.4.3 | Focus Order | A | Supports | Each screen swap moves focus to the freshly rendered `<main>`, so keyboard/AT users follow the transition rather than being stranded on removed controls. |
| 2.4.6 | Headings and Labels | AA | Supports | Each screen and panel has descriptive headings, including a visually hidden heading before each closed section of the recap and the year-end screen; the benefit selector has a legend and every package has a visible name, description, tier, and Talent allocation. |
| 2.4.7 | Focus Visible | AA | Supports | Added `:focus-visible { outline: 3px solid var(--accent) }`; previously the tool relied on the browser default only. |
| 3.1.1 | Language of Page | A | Supports | `<html lang="en">`. |
| 3.2.1 / 3.2.2 | On Focus / On Input | A | Supports | Selecting a package changes only the radio group's checked state; screens advance only on explicit "End Turn"/"Begin Year"/button activation. |
| 3.3.1 / 3.3.2 | Error Identification / Labels or Instructions | A | Supports | Every package commits exactly 1,000 Talents, eliminating over-budget input; the package legend and the checked radio state give the control's purpose and result, and the seed field is labelled with a default value. |
| 4.1.1 | Parsing | A | Supports | Valid HTML5, unique `id`s, well-formed nesting. Per the W3C 2.1 erratum this SC "should be considered as always satisfied for any content using HTML or XML." Retained here because WCAG 2.1 includes it. |
| 4.1.2 | Name, Role, Value | A | Supports | Native radio controls expose name, role, and checked state; every visible package also states its four allocations and tiers. Debrief charts expose `role="img"` names. |
| 4.1.3 | Status Messages | AA | Supports | The top-bar turn indicator is `role="status" aria-live="polite"`, and the debrief's "Copied" confirmation is an `aria-live="polite"` region. The chosen package is conveyed by the native radio group's checked state. |

---

## Table 2 — New in WCAG 2.2 (delta over 2.1)

| SC | Name | Level | Status | Notes |
|----|------|-------|--------|-------|
| 2.4.11 | Focus Not Obscured (Minimum) | AA | Supports | No sticky/overlapping UI; a focused element is never hidden by author content. |
| 2.4.12 | Focus Not Obscured (Enhanced) | AAA | Supports | (Beyond AA target) — same basis as 2.4.11. |
| 2.4.13 | Focus Appearance | AAA | Supports | (Beyond AA target) — 3px solid ring with 2px offset. |
| 2.5.7 | Dragging Movements | AA | Not Applicable | The benefit-package radio controls require no dragging movement. |
| 2.5.8 | Target Size (Minimum) | AA | Supports | Buttons and package-choice cards have padded, native radio targets; no range-input exception is relied upon. |
| 3.2.6 | Consistent Help | A | Not Applicable | Single-page tool with no help/contact mechanism to keep consistent across pages. |
| 3.3.7 | Redundant Entry | A | Supports | The previous year's package is preselected on the next turn, so students adjust a plan rather than recreate it. After a refresh, a button on the first screen continues the saved campaign. |
| 3.3.8 | Accessible Authentication (Minimum) | AA | Not Applicable | No login or authentication; the debrief's results summary is generated for the student to copy, not entered. |
| 3.3.9 | Accessible Authentication (Enhanced) | AAA | Not Applicable | No authentication. |
| 4.1.1 | Parsing | — | *Removed in 2.2* | Removed from WCAG 2.2. Still evaluated above for WCAG 2.1 (Supports). |

---

## Remediation applied in this audit

1. **Contrast (1.4.3).** Darkened the amber "youth" recruit bar from `#c98b3b` to `#96611a` so its white label meets 4.5:1.
2. **Bypass blocks + focus visible (2.4.1 / 2.4.7).** Added a "Skip to main content" link and a `:focus-visible` accent ring; added `.visually-hidden` helper.
3. **Benefit-package semantics (1.3.1 / 4.1.2).** Replaced sliders with a labelled native radio group. Every package visibly states its benefit tiers and Talent amounts.
4. **Status messages (4.1.3).** Made the top-bar turn indicator `role="status" aria-live="polite"`.
5. **Charts (1.1.1).** Gave the three debrief Chart.js canvases `role="img"` with descriptive `aria-label`s (backed by adjacent explanatory prose).
6. **Focus order (2.4.3).** Moved focus into the freshly rendered `<main>` on every screen transition.
7. **Chart data (1.1.1 / 1.3.1), 2026-12-16.** Added a Year-by-year data table with every plotted value, and replaced the developer-console chart fallback with a pointer to that table.
8. **Headings, chart data and reflow (1.3.1 / 1.1.1 / 1.4.10), 2026-12-25.** Restored a heading for each closed section, added total desertions to the data table, named the recruit groups by side in the chart description, and made the charts taller on narrow phones.

---

## ADA statement

The U.S. Department of Justice's April 2024 final rule under **ADA Title II** adopts **WCAG 2.1 Level AA** as the technical standard for web content of state and local government entities. This webtool meets WCAG 2.1 Level AA and the current **WCAG 2.2 Level AA** superset, and therefore satisfies that technical standard. This report may be retained as the accessibility compliance record for the tool.

## Appendix A — Measured contrast ratios (AA threshold 4.5:1 text, 3:1 non-text)

| Element | Foreground | Background | Ratio | Result |
|---------|-----------|-----------|-------|--------|
| Body ink | `#2b2722` | `#f7f3e8` | 13.38 | Pass |
| Muted text (on page) | `#6e655a` | `#f7f3e8` | 5.16 | Pass |
| Accent heading / value | `#8a3a1f` | `#fffaf0` | 7.46 | Pass |
| Primary button text | `#fffaf0` | `#8a3a1f` | 7.46 | Pass |
| Top-bar title | `#f3e6c8` | `#5b1a08` | 10.63 | Pass |
| Status bar | `#d4b896` | `#3d1005` | 8.70 | Pass |
| Intensity chip — high | `#8a3a1f` | `#f3cdb0` | 5.24 | Pass |
| Intensity chip — siege | `#4a1306` | `#d8b1a3` | 7.74 | Pass |
| "Good" stat (recruits) | `#2c6e3a` | `#fffefa` | 6.12 | Pass |
| "Bad" stat (casualties) | `#a8351a` | `#fffefa` | 6.53 | Pass |
| Recruit bar label — youth (darkened) | `#fffaf0` | `#96611a` | 5.02 | Pass |
| Recruit bar label — veterans | `#fffaf0` | `#8a3a1f` | 7.46 | Pass |
| Recruit bar label — conscripts | `#fffaf0` | `#5e7a3a` | 4.67 | Pass |
| Focus ring (non-text) | `#8a3a1f` | `#f7f3e8` | 7.00 | Pass (≥3:1) |
