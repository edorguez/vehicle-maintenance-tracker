# Design direction: the diagnostic bay

This file overrides any generic advice from design skills.

## Concept
A technician's X-ray bay at night. The car is a translucent scan; the things that need work glow. Calm and precise, not a video game. Color is reserved for meaning.

## Tokens (define once as CSS variables in Tailwind `@theme`, and import the same values in the 3D materials)

| Token | Value | Use |
|-------|-------|-----|
| `bay` | `#07111A` | page background |
| `panel` | `#0D1B26` | surfaces |
| `line` | `#23404F` | dividers, grid |
| `ink` | `#E6F1F5` | primary text |
| `ink-muted` | `#8FA8B5` | secondary text |
| `scan` | `#6FD6F2` | interaction: focus, selection, links, primary button (dark text on it) |
| `good` | `#3DDC97` | Good |
| `soon` | `#FFC145` | Due soon |
| `alert` | `#FF6B6B` | Overdue and Needs repair |
| `unknown` | `#8696A3` | No data |

Status is never color alone: `● Good`, `▲ Due soon`, `■ Overdue`, `◆ Needs repair`, `○ No data`, `— Untracked`. Untracked uses `unknown` without implying a missing service history.

## Type (self-hosted via Fontsource so Docker builds do not depend on Google Fonts)
- Display: Saira Variable, condensed width for headings and the car name.
- Body: IBM Plex Sans.
- Data (mileage, money, dates): IBM Plex Mono, tabular figures.
- Sentence case. Scale 12 / 14 / 16 / 20 / 28 / 44.

## Shape and texture
Radius 4px (controls) and 8px (panels). 1px lines instead of drop shadows. A faint floor grid under the car. One signature element: the horizontal **scan line** used when data is (re)read.

**Avoid:** purple gradients, glassmorphism everywhere, identical rounded cards in a 3-column grid, emoji as icons, centered hero marketing layouts, neon on every border.

## Garage layout

```
┌ Vehicle Maintenance Tracker   Garage History Costs Paperwork Settings    52,300 mi  [Log service] ┐
├───────────────────────────────────────────────────────────┬─────────────────────┤
│                  ( Parts | Fluids )                      │ Needs attention     │
│                                                          │ ◆ Suspension        │
│                 3D X-ray car on floor grid               │ ■ Tires             │
│                                         [reset view]     │ ■ Inspection expired│
├───────────────────────────────────────────────────────────┴─────────────────────┤
│ Parts mode: dense rows: symbol · name · life bar · last serviced · due          │
│ plus untracked seats, radio and body rows with history and Untracked status     │
│ Fluids mode: five tank gauges labelled "service life left" (not a fluid level)  │
└────────────────────────────────────────────────────────────────────────────────┘
Selecting a component opens a right drawer: status, last service, due, spend,
history, [Log service] and, for tracked components, [Report a problem] or open-issue
details with a delete action, plus [Edit interval] linking to the relevant setting.
```

Component attention opens the drawer. Renewal attention links to `/paperwork`. Logging an
Inspection service does not automatically renew an Inspection renewal.

The panel, drawer and renewals list each have loading, empty and error states. A new user sees all
13 tracked rows in No data plus the untracked rows, with one "Log your first service" prompt; the
rows are not replaced by an empty placeholder.
Below 900px: stage 45vh, attention rail moves under it, drawer becomes a bottom sheet.

## 3D art direction
- Built **procedurally** from three.js geometry (no downloaded model, no license risk, every component is its own group). Length on +X (front), about 4.4 × 1.4 × 1.8 units.
- Shell: extruded side profile, low-opacity fresnel material plus edge lines. It is selectable as `body` but raycasting prioritizes smaller parts so the shell never blocks clicks on them.
- Meshes: engine block (front), battery, transmission behind engine, exhaust pipe and muffler to the rear, steering wheel, column and rack, 4 coil springs, 4 brake discs with calipers, 4 tires with rims, seats, dash radio.
- Fluid containers: oil pan, radiator (coolant), brake reservoir, transmission pan, washer bottle. Dim in Parts mode, emphasized in Fluids mode.
- `group.name` equals the component key. One map from key to meshes; no per-part special cases in interaction code.
- Healthy parts glow softly; attention states glow stronger and Needs repair pulses slowly. Bloom is subtle and optional.
- Orbit controls: damped, no panning, limited zoom and polar angle, slow idle rotation that stops on first interaction.
- Hover: outline plus an HTML label (name, status). Click: camera eases to the part. Enlarge invisible hit areas for thin parts (steering, exhaust).
- Performance: reuse geometries and materials, DPR capped at 2, fewer than 150 draw calls, load the scene with `next/dynamic` (`ssr: false`). Measure a 10-second idle sample with the Chrome performance panel on the recorded test laptop/browser; target about 60 fps.
- Without WebGL: show a message and the full component panel, including untracked rows and drawer history.

## Motion (GSAP with `useGSAP`; presets live in `web/src/lib/motion.ts`)
Rule: motion explains a change (entering, scanning, selecting, saving). Nothing loops except the idle rotation and the repair pulse.

| Moment | Animation | Duration |
|--------|-----------|----------|
| Login enters | SVG car outline draws (DrawSVG), headline reveals (SplitText), form fields stagger | ≤ 1.2 s, form usable immediately |
| Sign in | "Ignition": scan line sweeps, view hands over to the garage | 0.6 s |
| Garage first load | Car materializes front to back, then a **diagnostic sweep** colors components in order; rows stagger and bars fill | ≤ 2 s, skippable by any input |
| Parts ↔ Fluids | Pill indicator slides (Flip), non-relevant meshes fade, panel crossfades | 0.4 s |
| Hover | Emissive and outline ease in | 0.15 s |
| Select | Camera and target tween, drawer slides in | 0.7 s / 0.3 s |
| **Service saved** | Scan line over the part, color tweens red → green, bar refills, totals count up | 1 s |
| Route change, list changes | Short fade and rise; Flip for reordering | ≤ 0.3 s |

`gsap.matchMedia()` handles `prefers-reduced-motion`: replace movement with instant states or short fades. Also stop idle rotation and the repair pulse under reduced motion; they are motion loops even though they are not GSAP transitions. Never block input while animating. Clean up every tween on unmount and test cleanup on route changes.

## Interface copy
Plain and specific: "Log service", "Report a problem", "No history yet. Log your first service." Errors say what happened and what to do. Use "brakes", "steering", "coolant".

## Accessibility (WCAG 2.2 AA)
The component panel is the keyboard and screen-reader equivalent of the 3D car. Visible `scan` focus ring, labelled form fields, focus trapped in dialogs, status changes announced politely, canvas marked decorative with a text description. Axe runs on every route and on the component drawer and log-service dialog; the full reviewer path is operable by keyboard. Lighthouse accessibility on login and history is at least 95.
