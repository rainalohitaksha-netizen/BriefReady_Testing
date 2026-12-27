---
name: "BriefReady Editorial System"
description: "An editorial, proofreader-inspired design system pairing warm paper surfaces, deep ink, indigo accents, and Fraunces/Inter typography with a three-state evidence status language."
---

## Overview

BriefReady is a calm, editorial workspace built for freelancers, studios, and agencies who turn messy client messages into honest project briefs. The interface feels like a smart paper document annotated with crisp proofreader's marks: generous margins, clear typographic hierarchy, hairline borders, and zero decorative clutter. Every claim is traceable to the client's exact words, and every gap is surfaced openly.

No stock photography, no gradient blobs, and no glassmorphism are used anywhere in the system.

## Colors

The palette pairs warm off-white paper surfaces (`surface`) and deep ink (`on-surface`) with a decisive indigo accent (`primary`) for primary actions and evidence traces. Three semantic status families—Confirmed (green), Unclear (amber), and Missing (red)—always pair color with an icon and text label so status is never conveyed by color alone.

```yaml
colors:
  primary: "#4338CA"
  on-primary: "#FFFFFF"
  primary-container: "#3730A3"
  on-primary-container: "#FFFFFF"
  primary-tint: "#EEF2FF"
  secondary: "#5A5893"
  on-secondary: "#FFFFFF"
  secondary-container: "#E4E0F3"
  on-secondary-container: "#161A2B"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#7F1D1D"
  background: "#FAF8F3"
  on-background: "#161A2B"
  surface: "#FAF8F3"
  surface-dim: "#E8E4DA"
  surface-bright: "#FAF8F3"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F5F2EA"
  surface-container: "#EFECE2"
  surface-container-high: "#EAE6DA"
  surface-container-highest: "#E3DFD1"
  on-surface: "#161A2B"
  surface-variant: "#E4E0F3"
  on-surface-variant: "#474B5E"
  outline: "#6E7285"
  outline-variant: "#DCD7CC"
  inverse-surface: "#161A2B"
  inverse-on-surface: "#FAF8F3"
  confirmed: "#15803D"
  on-confirmed: "#FFFFFF"
  confirmed-container: "#DCFCE7"
  on-confirmed-container: "#14532D"
  confirmed-tint: "#F0FDF4"
  unclear: "#B45309"
  on-unclear: "#FFFFFF"
  unclear-container: "#FEF3C7"
  on-unclear-container: "#78350F"
  unclear-tint: "#FFFBEB"
  missing: "#B91C1C"
  on-missing: "#FFFFFF"
  missing-container: "#FEE2E2"
  on-missing-container: "#7F1D1D"
  missing-tint: "#FEF2F2"
```

## Typography

Headings use **Fraunces** for an editorial, literary authority that anchors page titles, section headers, and brief headings. Body copy, form inputs, status badges, and UI controls use **Inter** for crisp legibility at small sizes and clean tabular numbers in readiness counts.

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
```

## Layout & Spacing

Desktop uses a centered max-width container (`1280px`) with generous outer margins (`32px`) and a 12-column grid (`24px` gutters). On the Review Workspace, the original client message and the structured status cards sit side by side in a balanced 5/7 or 6/6 split so evidence trace lines span cleanly across the gutter. On mobile (`< 768px`), multi-column splits collapse into tabbed single-column views (`16px` page margins, `12px`–`16px` gaps) so users can switch between Original Message and Status Cards without endless scrolling.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 32px
  page-margin-mobile: 16px
```

## Elevation & Depth

BriefReady relies on **crisp hairline borders** (`1px solid` using `outline-variant`) and subtle **tonal surface steps** (`surface` -> `surface-container-lowest` for paper cards -> `surface-container-low` for secondary panels). Popovers such as the Vague Word Lens use a crisp `1px` border and a subtle, tight ink shadow rather than heavy ambient blur. No glassmorphism or `backdrop-blur` is used.

## Shapes

Corners are crisp and editorial—softened enough to feel approachable, never pill-bloated on cards or inputs. Badges and status pills use full rounding (`full`) to distinguish inline proofreader marks from rectangular document cards (`md` / `lg`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion is quick, purposeful, and understated. Hovering or tapping an Evidence Trace item highlights both the card and the source phrase within `120ms` and draws the connecting proofreader line cleanly. Popovers open in `160ms` with an ease-out curve. All motion respects `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is honest, direct, and plain-spoken. Never invent details the client did not provide (never guess page counts, budgets, launch dates, or content).

- **Tone**: Helpful, candid, editorial. Like a sharp project lead marking up a client email.
- **Capitalisation**: Sentence case for headings, buttons, tabs, and status labels.
- **Status Labels**: Always `Confirmed`, `Unclear`, `Missing`—each paired with its icon (`check_circle`, `help`, `radio_button_unchecked` / dashed circle) and semantic color.
- **Action Labels**: Specific verb phrases (`Try an example`, `Review request`, `Save answer`, `Copy brief`, `Copy message`).
- **Empty, Loading, and Error States**: Always state plainly what is missing or what failed and give a direct next action (e.g., "Paste a client message to begin" or "Please paste at least a short sentence before reviewing.").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
