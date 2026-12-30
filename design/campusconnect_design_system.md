---
name: "CampusConnect Design System"
description: "Clean, modern, student-friendly college event management platform with crisp white and light gray surfaces, indigo primary actions, and Inter typography."
---

## Overview

CampusConnect is a clean, approachable college event management platform designed for students, club organizers, and campus administrators. The visual language balances clarity and warmth: crisp white cards sit over a soft light-gray canvas, anchored by a confident indigo primary color that guides key actions like event registration, publishing, and approvals.

The design style is **Modern Minimalist** with soft ambient elevation, generous breathing room, and clear typographic hierarchy using **Inter**. Every surface is built to keep dense event schedules, capacity metrics, and participant rosters scannable at a glance across desktop and mobile viewports.

## Colors

The palette pairs a vibrant yet accessible Indigo (`#4F46E5`) primary with neutral slate-gray surfaces (`#F8FAFC` page canvas and `#FFFFFF` elevated cards) so content stays legible and uncluttered. Semantic status colors are reserved strictly for approval states, seat availability, and category badges.

- **Primary:** Deep Indigo (`#4F46E5` in light mode) for primary buttons, active role highlights, and key interactive states.
- **Surfaces:** Pure white (`#FFFFFF`) for cards, modals, and tables, layered over a soft neutral gray (`#F8FAFC`) background.
- **Semantic Status:** Emerald green for Approved / Registered states, Amber for Pending / Low-seat warnings, and Crimson for Rejected / Destructive actions.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1E3A8A"
  light:
    primary: "#4F46E5"
    on-primary: "#FFFFFF"
    primary-container: "#EEF2FF"
    on-primary-container: "#312E81"
    secondary: "#475569"
    on-secondary: "#FFFFFF"
    secondary-container: "#F1F5F9"
    on-secondary-container: "#1E293B"
    tertiary: "#7C3AED"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#F3E8FF"
    on-tertiary-container: "#4C1D95"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#F8FAFC"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#F1F5F9"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#1E293B"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#A5B4FC"
  dark:
    primary: "#A5B4FC"
    on-primary: "#1E1B4B"
    primary-container: "#3730A3"
    on-primary-container: "#E0E7FF"
    secondary: "#CBD5E1"
    on-secondary: "#1E293B"
    secondary-container: "#334155"
    on-secondary-container: "#F1F5F9"
    tertiary: "#DDD6FE"
    on-tertiary: "#4C1D95"
    tertiary-container: "#5B21B6"
    on-tertiary-container: "#F3E8FF"
    error: "#FCA5A5"
    on-error: "#7F1D1D"
    error-container: "#991B1B"
    on-error-container: "#FEE2E2"
    background: "#0F172A"
    on-background: "#F8FAFC"
    surface: "#0F172A"
    surface-dim: "#0F172A"
    surface-bright: "#334155"
    surface-container-lowest: "#020617"
    surface-container-low: "#1E293B"
    surface-container: "#1E293B"
    surface-container-high: "#334155"
    surface-container-highest: "#475569"
    on-surface: "#F8FAFC"
    surface-variant: "#334155"
    on-surface-variant: "#CBD5E1"
    outline: "#94A3B8"
    outline-variant: "#334155"
    inverse-surface: "#F8FAFC"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#4F46E5"
```

## Typography

CampusConnect uses **Inter** across all display, heading, body, and UI label roles for crisp legibility on dense event cards and data tables, paired with **Red Hat Mono** for roll numbers, capacity ratios, and tabular identifiers.

```yaml
typography:
  display-md:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-md-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Fixed-Max-Width Grid** (`max-w-7xl`, centered at 1280px) on desktop with a persistent top navigation bar, collapsing cleanly to a **Fluid Grid** single-column stack on mobile (`390px`). Spacing follows a strict 4px/8px grid so card padding, table cell rhythm, and section gaps align cleanly.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface contrast** and **soft ambient shadows** rather than heavy borders. Elevated white cards (`surface-container-lowest`) sit on the `#F8FAFC` canvas with a subtle `1px` `outline-variant` border and a soft diffused shadow (`shadow-sm` / `0 1px 3px rgba(15, 23, 42, 0.06)`). Modals use a slightly deeper ambient shadow (`shadow-xl`) over a dark translucent scrim.

## Shapes

Friendly, approachable rounded corners unify every interactive element: `16px` (`lg`) on event and stat cards, `12px` (`md`) on modals and tables, `8px` (`DEFAULT`) on buttons and form inputs, and `9999px` (`full`) on category filter pills and status badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and responsive. Button hovers, role switcher transitions, and filter pill toggles complete within `120ms` using `ease-out`, while modal dialogs enter over `200ms` with gentle deceleration. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is clear, encouraging, and student-friendly, written in sentence case for body copy and concise title case for event titles and buttons. Action buttons always use specific verbs (`Register`, `Create Event`, `View Participants`, `Export CSV`, `Approve`, `Reject`). Empty states explain why nothing is shown and offer a clear next action (such as clearing filters or creating a new event). Dates follow `MMM D, YYYY` (e.g., `Jan 18, 2027`) and times use 12-hour format (`2:00 PM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
