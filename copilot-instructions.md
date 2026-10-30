# AAS (Autonomous AI Suite) — Copilot Instructions

## Token discipline
- Do NOT ask for or re-paste the full design spec, screenshots, or old HTML files.
- Use only the tokens below. If something's missing, pick the closest existing token — don't invent new hex values.
- Keep answers and diffs minimal: change only what's needed, no restating unchanged code, no verbose explanations unless asked.
- Before starting work, check `DECISIONS.md` for standing choices and `LOGS.md` for recent changes so you don't re-ask settled questions.
- After finishing a task, append one entry to `LOGS.md`. If you made a design/architecture choice (not just a code edit), also append one entry to `DECISIONS.md`. Keep both entries to 1–2 lines.

## Brand
Premium, executive, calm, confident. Glassmorphism + minimalism. Frosted surfaces, subtle motion, high clarity. Font: Inter. Icons: Lucide only (no robot/sparkle icons).

## Color tokens
| Token | Hex |
|---|---|
| background / surface | #13121b |
| surface-container | #1f1f28 |
| surface-container-high | #2a2933 |
| on-surface | #e4e1ee |
| on-surface-variant | #c7c4d8 |
| outline-variant | #464555 |
| primary | #c4c0ff |
| on-primary | #2000a4 |
| primary-container | #8781ff |
| secondary | #bdf4ff |
| secondary-container | #00e3fd |
| tertiary | #ffb785 |
| error | #ffb4ab |
| deep-charcoal (base bg) | #0A0C14 |
| soft-gray-blue (light bg) | #F0F2F5 |
| glass-border | rgba(255,255,255,0.12) |

## Type scale (Inter only, max 3 sizes/screen)
- display-lg: 32px / 700 / 1.2 / -0.02em
- headline-md: 24px / 600 / 1.3
- body-lg: 16px / 400 / 1.6
- body-sm: 14px / 400 / 1.5
- label-caps: 12px / 600 / 1.0 / +0.05em (uppercase labels)

## Layout
- 8pt grid. Gutter 24px, mobile margin 16px, desktop margin 32px.
- Radius: sm 4px, default 8px, md 12px, lg 16px, xl 24px, full pill.
- Cards: modular glass panels, minimal internal padding, no internal borders, never touch screen edges.

## Components
- Sidebar: collapsible glass panel, Lucide icons, glow underline on active.
- AI Chat: floating glass panel, asymmetric rounded bubbles.
- Buttons: solid accent = primary CTA; glass-frosted = secondary.
- Notifications: bell + numeric badge, top bar.
