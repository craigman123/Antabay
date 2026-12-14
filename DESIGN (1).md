# Antabay Design System

Glassmorphism on a cyan palette. Frosted glass panels float over a soft cyan background and over the map. The look should feel calm and clear, because people read this app during bad weather and need the answer fast.

Every page and component must follow this file. If a rule here conflicts with a quick fix, follow this file.

## 1. Principles

1. **Readability beats effect.** Glass is a surface style, not decoration. If text is hard to read, make the panel more opaque.
2. **Cyan is the brand, not the warning.** Cyan means "Antabay" (buttons, links, focus, selection). Flood risk uses its own status colors (section 3.3) so a risk level is never confused with a brand accent.
3. **Few layers.** At most two stacked glass layers on screen (for example a page card plus a modal). More than that gets muddy and slow.
4. **Works without blur.** Every glass surface must still look right and be readable when `backdrop-filter` is not supported or is switched off.
5. **Map first.** On the map screen the map is the content. Glass panels sit at the edges and stay small.

## 2. Tech notes

- Stack: React + TypeScript via Inertia, styled in `resources/css/app.css`.
- Define all colors, blur, radius, and shadow values as CSS variables on `:root` (section 9). Components use the variables. Do not hardcode hex values in components.
- If Tailwind is added later, map these variables into the Tailwind theme instead of redefining the values.
- Keep page files in `resources/js/pages/` (lowercase `pages`).

## 3. Color

### 3.1 Cyan scale (brand)

| Token | Hex | Use |
|---|---|---|
| `--cyan-50` | `#ecfeff` | Page tint (light mode) |
| `--cyan-100` | `#cffafe` | Subtle fills, hover on glass |
| `--cyan-200` | `#a5f3fc` | Borders on glass, soft highlights |
| `--cyan-300` | `#67e8f9` | Glow, charts (secondary) |
| `--cyan-400` | `#22d3ee` | Focus ring, active indicators |
| `--cyan-500` | `#06b6d4` | Primary accent |
| `--cyan-600` | `#0891b2` | Primary button, links |
| `--cyan-700` | `#0e7490` | Primary button hover, progress bar |
| `--cyan-800` | `#155e75` | Strong text accent |
| `--cyan-900` | `#164e63` | Headings in light mode |
| `--cyan-950` | `#083344` | Body text in light mode, dark mode background |

### 3.2 Neutrals

Use a slightly cool slate so neutrals sit well next to cyan.

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#083344` | Main text (light mode) |
| `--ink-muted` | `#3b6475` | Secondary text (light mode) |
| `--ink-inverse` | `#ecfeff` | Main text (dark mode) |
| `--ink-inverse-muted` | `#a5d5e0` | Secondary text (dark mode) |
| `--white` | `#ffffff` | Glass fill base |

### 3.3 Flood status colors

Used only for flood risk, alerts, and rainfall levels. Never use these for buttons or decoration. Always pair the color with a label or icon, never color alone.

| Level | Token | Hex | Label |
|---|---|---|---|
| Safe / low | `--status-safe` | `#16a34a` | Low |
| Watch | `--status-watch` | `#eab308` | Watch |
| Warning | `--status-warning` | `#f97316` | Warning |
| Danger | `--status-danger` | `#dc2626` | Danger |
| No data | `--status-nodata` | `#64748b` | No data |

Status chips use a solid darker text color on a light tint of the same hue (for example `#7f1d1d` on `#fee2e2` for Danger) so they pass contrast on glass.

### 3.4 Backgrounds

The page background is a soft cyan gradient with a few blurred color blobs behind the glass. Glass needs something colorful behind it, or the blur has nothing to show.

- Light: `linear-gradient(135deg, #ecfeff 0%, #cffafe 45%, #a5f3fc 100%)`
- Dark: `linear-gradient(135deg, #021b24 0%, #083344 55%, #0e4a5e 100%)`
- Blobs: two or three circles, 300 to 500 px, `--cyan-300` and `--cyan-500` at 35% opacity, `filter: blur(80px)`, fixed behind content, `pointer-events: none`.

## 4. Glass surfaces

Three levels. Higher level means more opaque and more important content.

| Level | Name | Fill (light) | Fill (dark) | Blur | Use |
|---|---|---|---|---|---|
| 1 | `glass-subtle` | `rgba(255,255,255,0.35)` | `rgba(8,51,68,0.35)` | 10px | Map chips, tooltips, hover states |
| 2 | `glass` | `rgba(255,255,255,0.55)` | `rgba(8,51,68,0.55)` | 16px | Cards, panels, sidebars, nav |
| 3 | `glass-strong` | `rgba(255,255,255,0.78)` | `rgba(8,51,68,0.78)` | 24px | Modals, forms, long text, alerts |

Every glass surface has:

- `backdrop-filter: blur(var(--blur)) saturate(140%)`
- 1px border: `rgba(255,255,255,0.6)` in light mode, `rgba(165,243,252,0.25)` in dark mode
- Shadow: `0 8px 32px rgba(8, 51, 68, 0.15)`
- A thin top highlight: `inset 0 1px 0 rgba(255,255,255,0.7)` in light mode
- Radius from section 6

Rules:

- Put long paragraphs, tables, and form fields on `glass-strong`, not `glass-subtle`.
- Do not put glass directly on glass of the same level.
- Do not use blur on elements that scroll or animate every frame (long lists, map layers). Use a solid translucent fill there.
- Do not use more than 6 blurred elements visible at once on mobile.

### 4.1 Fallbacks (required)

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass, .glass-subtle, .glass-strong {
    background: rgba(255, 255, 255, 0.92);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .glass, .glass-subtle, .glass-strong {
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: none;
  }
}
```

In dark mode the fallback fill is `rgba(8, 51, 68, 0.95)`.

## 5. Typography

- Font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", system-ui, sans-serif`. Load the Inter variable font for Windows and keep the platform fallbacks.
- Apply `-webkit-font-smoothing: antialiased`; use `letter-spacing: -0.01em` for body text and `-0.02em` for headings.
- Numbers (rainfall mm, water depth, time): use `font-variant-numeric: tabular-nums`.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 32 / 40 | 700 | Page title (once per page) |
| Heading 1 | 24 / 32 | 700 | Section title |
| Heading 2 | 20 / 28 | 600 | Card title |
| Body | 16 / 24 | 400 | Default text |
| Small | 14 / 20 | 400 | Helper text, table cells |
| Caption | 12 / 16 | 500 | Labels, chips, map legends |

Body text never goes below 14 px. Text on glass uses `--ink` in light mode and `--ink-inverse` in dark mode.

## 6. Shape, spacing, depth

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64. Use only these.
- Radius: `--radius-sm` 8px (chips, inputs), `--radius-md` 14px (buttons), `--radius-lg` 20px (cards), `--radius-xl` 28px (modals, bottom sheets), `--radius-full` for pills and avatars.
- Card padding: 16 on mobile, 24 on desktop.
- Page max width: 1200px, centered. The map screen is full width.
- Shadows: soft and cyan-tinted only (`rgba(8,51,68,...)`). No black shadows.

## 7. Components

### 7.1 Buttons

| Type | Style |
|---|---|
| Primary | Fill `--cyan-600`, white text, hover `--cyan-700`, radius md. Soft glow `0 4px 16px rgba(6,182,212,0.35)` |
| Secondary | `glass` fill, `--cyan-800` text, border cyan-200, hover fill `--cyan-100` |
| Ghost | No fill, `--cyan-700` text, hover `glass-subtle` |
| Danger | Fill `--status-danger`, white text. Only for destructive actions |

- Minimum height 44px on touch screens.
- Disabled: 50% opacity, `cursor: not-allowed`, no glow.
- Only one primary button per section.

### 7.2 Cards and panels

`glass` fill, radius lg, padding 16/24. A card title uses Heading 2. Put the key number or status first, details below. Cards that contain tables or forms use `glass-strong`.

### 7.3 Inputs

`glass-strong` fill, 1px border `--cyan-200`, radius sm, height 44px. Focus: border `--cyan-500` plus ring `0 0 0 3px rgba(34,211,238,0.35)`. Error: border `--status-danger`, error text below in Small. Labels sit above inputs, never as placeholder-only.

### 7.4 Navigation

- Top bar (web): `glass` fill, sticky, radius `0 0 var(--radius-lg) var(--radius-lg)`, logo left, links right. Active link: `--cyan-700` text with a 2px `--cyan-400` underline.
- Bottom bar (mobile web and Flutter): `glass` fill, 4 items max, active icon `--cyan-600` with a small pill behind it.

### 7.5 Modals and bottom sheets

`glass-strong`, radius xl, centered on desktop, bottom sheet on mobile. The page behind gets a `rgba(8,51,68,0.35)` scrim. Close with the X button, the Escape key, and a click on the scrim. Trap focus inside while open.

### 7.6 Status chips and alerts

- Chip: pill shape, Caption text, an icon, and the label (for example "Warning").
- Alert banner: `glass-strong` with a 4px left border in the status color, icon, title, one line of detail, and a time stamp.
- A Danger alert is the only place a solid colored fill (not glass) is allowed for a whole banner.

### 7.7 Map overlays

- Search box, layer switch, legend, and area info card are small `glass` panels pinned to the edges, with 12px margin from the screen edge.
- Area info card slides up as a bottom sheet on mobile.
- Flood layers on the map use status colors at 40 to 55% opacity so streets stay visible.
- Show a legend whenever a colored layer is on.
- Offline state: a `glass-subtle` chip at the top reading "Offline: using downloaded area data" with the pack date.

### 7.8 Tables and lists

Wrap in `glass-strong`. Row hover `rgba(207,250,254,0.6)`. Header row text Caption, uppercase, `--ink-muted`. On mobile, turn rows into stacked cards.

### 7.9 Charts

Main series `--cyan-500`, secondary `--cyan-300` and `--cyan-700`. Use status colors only when the chart shows risk levels. Show values in text or a tooltip, never color alone.

## 8. Motion

- Duration 150 to 250 ms, easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Allowed: fade, small slide (8 to 16 px), scale 0.98 to 1 on press.
- Hover lift on cards: `translateY(-2px)` only on desktop pointer devices.
- No looping or decorative animation on the map screen.
- Honor reduced motion:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 9. CSS tokens (paste into `resources/css/app.css`)

```css
:root {
  /* cyan scale */
  --cyan-50: #ecfeff;
  --cyan-100: #cffafe;
  --cyan-200: #a5f3fc;
  --cyan-300: #67e8f9;
  --cyan-400: #22d3ee;
  --cyan-500: #06b6d4;
  --cyan-600: #0891b2;
  --cyan-700: #0e7490;
  --cyan-800: #155e75;
  --cyan-900: #164e63;
  --cyan-950: #083344;

  /* status (flood risk only) */
  --status-safe: #16a34a;
  --status-watch: #eab308;
  --status-warning: #f97316;
  --status-danger: #dc2626;
  --status-nodata: #64748b;

  /* theme: light */
  --bg: linear-gradient(135deg, #ecfeff 0%, #cffafe 45%, #a5f3fc 100%);
  --ink: #083344;
  --ink-muted: #3b6475;
  --glass-subtle-bg: rgba(255, 255, 255, 0.35);
  --glass-bg: rgba(255, 255, 255, 0.55);
  --glass-strong-bg: rgba(255, 255, 255, 0.78);
  --glass-border: rgba(255, 255, 255, 0.6);
  --glass-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.7);
  --glass-shadow: 0 8px 32px rgba(8, 51, 68, 0.15);

  /* blur */
  --blur-subtle: 10px;
  --blur: 16px;
  --blur-strong: 24px;

  /* radius */
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --radius-xl: 28px;
  --radius-full: 999px;

  /* spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;

  color-scheme: light dark;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: linear-gradient(135deg, #021b24 0%, #083344 55%, #0e4a5e 100%);
    --ink: #ecfeff;
    --ink-muted: #a5d5e0;
    --glass-subtle-bg: rgba(8, 51, 68, 0.35);
    --glass-bg: rgba(8, 51, 68, 0.55);
    --glass-strong-bg: rgba(8, 51, 68, 0.78);
    --glass-border: rgba(165, 243, 252, 0.25);
    --glass-highlight: inset 0 1px 0 rgba(165, 243, 252, 0.15);
    --glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
  }
}

:root[data-theme="dark"] {
  --bg: linear-gradient(135deg, #021b24 0%, #083344 55%, #0e4a5e 100%);
  --ink: #ecfeff;
  --ink-muted: #a5d5e0;
  --glass-subtle-bg: rgba(8, 51, 68, 0.35);
  --glass-bg: rgba(8, 51, 68, 0.55);
  --glass-strong-bg: rgba(8, 51, 68, 0.78);
  --glass-border: rgba(165, 243, 252, 0.25);
  --glass-highlight: inset 0 1px 0 rgba(165, 243, 252, 0.15);
  --glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
}

body {
  margin: 0;
  min-height: 100vh;
  background: var(--bg);
  background-attachment: fixed;
  color: var(--ink);
  font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 16px;
  line-height: 1.5;
}

.glass,
.glass-subtle,
.glass-strong {
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow), var(--glass-highlight);
  border-radius: var(--radius-lg);
}

.glass-subtle {
  background: var(--glass-subtle-bg);
  -webkit-backdrop-filter: blur(var(--blur-subtle)) saturate(140%);
  backdrop-filter: blur(var(--blur-subtle)) saturate(140%);
}

.glass {
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--blur)) saturate(140%);
  backdrop-filter: blur(var(--blur)) saturate(140%);
}

.glass-strong {
  background: var(--glass-strong-bg);
  -webkit-backdrop-filter: blur(var(--blur-strong)) saturate(140%);
  backdrop-filter: blur(var(--blur-strong)) saturate(140%);
}

.btn-primary {
  background: var(--cyan-600);
  color: #fff;
  border: 0;
  border-radius: var(--radius-md);
  min-height: 44px;
  padding: 0 var(--space-5);
  font-weight: 600;
  box-shadow: 0 4px 16px rgba(6, 182, 212, 0.35);
  transition: background 0.2s, transform 0.2s;
}

.btn-primary:hover { background: var(--cyan-700); }
.btn-primary:active { transform: scale(0.98); }

:focus-visible {
  outline: 3px solid rgba(34, 211, 238, 0.6);
  outline-offset: 2px;
}

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass, .glass-subtle, .glass-strong { background: rgba(255, 255, 255, 0.92); }
}

@media (prefers-reduced-transparency: reduce) {
  .glass, .glass-subtle, .glass-strong {
    background: rgba(255, 255, 255, 0.95);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 10. Accessibility checklist

- Body text contrast at least 4.5:1 against the actual glass surface, tested over the busiest part of the background. Large text at least 3:1.
- Focus ring is always visible (`:focus-visible` rule above). Never remove outlines without a replacement.
- Touch targets at least 44 x 44 px.
- Risk level is shown by label and icon, not color alone.
- Every image and map layer has a text alternative, and the area status is also available as text.
- Support light and dark mode, `prefers-reduced-motion`, and `prefers-reduced-transparency`.
- Forms: labels, error text tied to the field, and keyboard-only operation.

## 11. Do and don't

| Do | Don't |
|---|---|
| Use cyan for brand and actions | Use cyan for risk levels |
| Put long text on `glass-strong` | Put paragraphs on `glass-subtle` |
| Keep two glass layers or fewer | Stack glass on glass on glass |
| Use CSS variables | Hardcode hex colors in components |
| Add the no-blur fallback | Assume `backdrop-filter` always works |
| Keep the map readable | Cover the map with large panels |
| Pair status color with a label | Show risk by color only |
| Use soft cyan-tinted shadows | Use heavy black shadows |

## 12. Before you merge a UI change

1. Check light and dark mode.
2. Check at 360 px wide and at desktop width.
3. Turn blur off in DevTools (or use the reduced-transparency setting) and confirm the page is still readable.
4. Tab through the page with the keyboard.
5. Run `npm run typecheck` and `npm run build`.
