# EAOS Calendar

A single-page planner for a military-to-civilian transition, built around two overlaid silos —
**Professional** and **Personal** — on one interactive calendar, with every date backplanned from a
selectable EAOS.

No build step, no dependencies, no backend. It is static HTML, CSS and vanilla JavaScript.

## What it does

**Two courses of action drive everything.**

| Timeline COA | SkillBridge | Length | Terminal leave | EAOS |
|---|---|---|---|---|
| A | 03JAN28 | 90 days | 60 days | 31MAY28 |
| B | 03JAN28 | 120 days | 60 days | 30JUN28 |
| C | 01FEB28 | 90 days | 60 days | 29JUN28 |
| D | 01FEB28 | 120 days | 60 days | 29JUL28 |

Degree COA is **MBA**, **JD** or **JD/MBA**. Switching either one re-derives every anchored date,
every preparation chain and the conflict list.

**Three views over the same data.**

- **Calendar** — 25 month cards, DEC 2026 through DEC 2028. Phase bands sit above each grid
  (GRE preparation, application season, NICoE, SkillBridge, terminal leave, school). Day cells carry
  one coloured bar per milestone. Click any day for the detail drawer.
- **Backplan** — a horizontal Gantt. Diamonds are key events, rings are gates, dots are preparation
  tasks, and the line behind a chain runs from the first prep task to the event it serves. A NOW line
  and a DOS line cut through it.
- **Checklist** — every milestone grouped by month, with three-state status.

**Conflict detection.** The app flags anything that collides: a professional gate landing inside the
NICoE four-week block, SkillBridge starting inside application season, too few days between EAOS and
the first day of school, and any statutory gate already in the past.

**Export.** `.ics` for any calendar app, `.csv` shaped for Google Calendar import, `.md` as a
printable checklist.

## Design

An editorial treatment: Source Serif for anything you read, Inter for anything you operate,
JetBrains Mono for anything you count. Hairline rules instead of cards and shadows. Oxblood is
structural — it marks sections and active state and belongs to no track.

The two silos are two chromatic families, so an overlay reads at a glance without labels.
Professional is cool and inky — blue, teal, green, slate. Personal is warm and earthen —
vermilion, amber, rose, olive. Both themes are defined at the token level and the page follows the
OS setting, with a manual override in the top bar.

## Load profile

A diverging stacked area under the masthead: professional load above the axis, personal below, one
band per track, measured in milestones per week and smoothed over a seven-week window. It is
redrawn from live state on every render, so it follows the courses of action, the silo and track
filters, and every milestone you add, move, re-date or complete. Hovering scrubs week by week.

## Layout

```
index.html               the page (single source of truth for markup)
assets/css/app.css       design tokens and every component
assets/js/data.js        COAs, silos, tracks, phases, 120 milestones
assets/js/app.js         state, date maths, conflicts, the three views, the drawer
sw.js                    offline shell — BUMP THE CACHE NAME when a shell file changes
manifest.webmanifest     installable app metadata
icon-180.png icon-512.png
tools/build-artifact.mjs generates dist/artifact.html
```

House Watch keeps everything in one `index.html`. This one splits the CSS and JS out, because the
plan data is 120 records you will want to edit by hand. The trade is one extra step: `sw.js` lists
every shell file, so adding a file means adding it there too.

### Editing the plan

Everything lives in `assets/js/data.js`. A milestone is:

```js
ev({ id:'gre-exam', t:'GRE — official test date', track:'grad', kind:'anchor',
     fixed:'2027-03-27', note:'Hard ceiling: not later than 31MAR27.' });
```

- `fixed:'YYYY-MM-DD'` pins a hard date. `rel:{ref:'dos',days:-180}` anchors it to a COA-derived
  date instead, so it moves when the COA changes. Refs are `sbStart`, `sbEnd`, `leaveStart`, `dos`,
  `schoolStart`, `gre`.
- `kind` is `anchor` (key event), `gate` (a deadline or a hard prerequisite) or `task`.
- `parent:'gre-exam'` makes it part of that event's preparation chain.
- `coa:{degree:['jd','joint']}` shows it only under those courses of action.
- `span:26` makes it a multi-day block.

### Storage

Progress, notes, date overrides and milestones you add yourself are saved to `localStorage` on the
deployed site. The same code also runs as a Claude artifact, where it saves to the artifact's shared
database instead — `window.claude.use('db')` if it resolves, `localStorage` if it does not.

## Running it locally

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`. Opening `index.html` as a `file://` URL works too, though the
service worker is skipped there.

To regenerate the Claude artifact build after editing:

```bash
node tools/build-artifact.mjs
```

## Deploying

Same as House Watch: **Settings → Pages → Build and deployment → Source: Deploy from a branch →
`main` / `(root)`**. Push to `main` and the site rebuilds. No Actions workflow, nothing to install.

It installs to a phone home screen like House Watch does, and runs offline from the service-worker
cache. **When you change `index.html`, the CSS or either JS file, bump `CACHE` in `sw.js`** —
otherwise phones keep serving the previous build.

## Caveats

Dates marked *anchored* are computed, not authoritative. Regulatory windows — the BDD filing window,
the NICoE twelve-month active-duty rule, pre-separation counselling, the VGLI conversion window —
change, and branch policy differs. Confirm each one against your transition office before you act on
it. MBA Round 1 and Round 2 dates for Fall 2028 entry are placeholders modelled on the current cycle;
schools publish the real ones around mid-2027. The 2027 SACC dates came from the official conference
site and are marked subject to change there.
