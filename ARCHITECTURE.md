# Architecture

A static, no-build, no-server single-page app for exploring a research-topics
knowledge graph. Everything observable in the browser derives from one CSV
file through a two-step pipeline.

## Big picture

```
research-topics.csv ──(node parse.mjs)──► data.js ──(<script src>)──► index.html
   source of truth        generated, committed        all views render from
   hand-curated           window.RESEARCH_DATA        window.RESEARCH_DATA
```

- **`research-topics.csv`** — one row per topic. Connections are *curated
  data*, not runtime heuristics: `connects_to_ids` holds resolved target ids
  **positionally aligned** with the human-readable `connects_to_raw`
  (pipe-separated; an empty slot = "this connection never resolved to a
  topic in the dataset" and renders as a faded chip). The connection graph is
  **symmetric**: every relationship is stored in both rows, and nothing derives
  reciprocity at runtime. **Curation rule: when adding a connection, add the
  back-link on the target row too.** (Until 2026-09-14 most edges were one-way
  — only ~19% reciprocated — which made in-degree a measure of how often a row
  happened to be mentioned rather than how connected a topic was; the symmetric
  closure added 666 back-links across 115 rows.) A row may still name one topic
  through two raw labels ("AI" and "machine learning" both resolve to Machine
  Learning): that is one relationship with two authored phrasings, kept in the
  CSV and deduped by target in the app.
- **`parse.mjs`** — pure transform + validation. Exports `parseCSV`,
  `csvToRecords`, `splitPipes`, `versionNum`, `buildPayload`; `main()` runs
  **only when executed directly** (`node parse.mjs`), so importing the module
  (tests, tooling) never rewrites `data.js`.
- **`data.js`** — committed generated artifact. GitHub Pages has no Node
  runtime, so any CSV edit must be followed by `node parse.mjs` and a commit
  of *both* files (deploy = serve repo root verbatim; `.nojekyll` keeps
  Jekyll out of the way).
- **`index.html`** — the current app, "The Vault": CSS + five views (Catalog,
  Knowledge Graph, Thinkers, Reader, Hubs) + a shared slide-over detail panel,
  in an editorial theme with light and dark palettes. No framework; d3@7 and
  marked@13 come from jsdelivr CDN.
- **`index.v0.html`** — the previous app: six views (Graph, Roadmap, Cards,
  Hubs, Disciplines, Creators) on a dark theme. Kept verbatim and reads the
  same `data.js`; both share the `rte:markedTopics` localStorage key. A redesign
  is a new file, not an in-place rewrite, so the old surface stays runnable.

## The version-agnostic convention (load-bearing)

Topics carry a dataset version tag (`v5`…`v8` today). **No code may hardcode
a version list.** Both layers derive versions from the data:

- `parse.mjs` builds `stats.byVersion` by grouping actual `version` values,
  naturally sorted via `versionNum()` ("v9" < "v10").
- `index.html` computes `ALL_VERSIONS` from `TOPICS` and feeds it to the
  filter sidebar, stats bar, graph legend, reset handler, and sorts.
- Per-version CSS (`.badge.vN`, `.bar.vN`, `.phase-card.vN`, `--accent-vN`)
  is **generated at boot** by `injectVersionStyles()`. Hand-picked accents
  live as `--accent-vN` in the `:root` block; versions without one get a
  deterministic golden-angle HSL fallback. Injection caveat: the generated
  stylesheet sits *after* the static one, so overlay rules use
  `:not(.marked)` to keep the static `.phase-card.marked` mint stripe
  winning at equal specificity.

History: v8 rows were once invisible because the app hardcoded
`new Set(["v5","v6","v7"])` while the parser happily emitted all rows —
if you add a version-dependent feature, derive it from `ALL_VERSIONS`.

## The Vault (`index.html`): a presentation layer, no pipeline edits

The redesign re-presents the *same* `window.RESEARCH_DATA` through three new
lenses computed **at boot, in `index.html`** — deliberately not in `parse.mjs`,
to keep the data pipeline (and `data.js`) untouched:

- **`DISCIPLINE_OF`** — `topic.id → {phase, name, color}`, built by scanning
  `DATA.disciplines[].topics[].targetId`. Each topic sits in exactly one
  discipline; its phase 1–10 maps to one of ten hand-picked accent colours
  (`DISCIPLINE_COLORS`). This discipline colour is the app's *primary* visual
  encoding (Catalog stripes/tags, graph node fill, Hubs bars); version is a
  secondary badge.
- **`NEIGHBOURS` / `DEGREE`** — `topic.id → Set<neighbour id>` and its size,
  folded from `DATA.edges` at boot. Because the stored graph is symmetric,
  in-degree and out-degree are the same number and summing them double-counts;
  because a row may name one topic through two raw labels, even a single
  direction can over-count. Collapsing to distinct neighbours fixes both.
  **Every view that ranks or sizes by connectedness reads `DEGREE`** — Catalog
  card "N links" and the "most connected" sort, graph node radius and the
  label-reveal ranking — so they cannot drift apart. The Hubs view is the one
  exception: it honours the version filter, so it recomputes neighbours against
  the visible set rather than reading the global map.
- **`LANE_OF` / `laneOf()`** — a "priority lane" (Start here / Foundations /
  Deep dives / Niche & emerging / Thinkers & texts) derived by keyword-matching
  `groupLabel`. Pure presentation; used only as a Catalog filter (there is no
  Priority Board view).
- **`buildThinkerIndex()`** — aggregates `keyFigures` across the *visible*
  topics into `person → [topicId]` for the Thinkers view, so the version filter
  narrows it. A `looksLikePerson()` display-time filter drops the ~104
  non-name tokens `key_figures` also carries (publication years, all-lowercase
  concept terms, quoted titles) — leaving ~1060 people; cards feature the 61 who
  thread through 2+ topics. The filter is Thinkers-only: the Catalog cards and
  detail panel still show each topic's `key_figures` verbatim.

Shared filtering still flows through `isTopicVisible()` / `visibleTopics()`
(now version + discipline + lane + progress + search), so every view honours the
version filter — editable from both the Catalog rail and the graph legend chips.
All four checkbox groups are **faceted**: each `STATE` Set holds exactly the checked
boxes, and an empty group means "no constraint" (that facet shows all). So **Reset
filters** restores full Sets (every box checked) while **Unselect all** empties every
group — both leave the full catalog visible, but the latter is a one-click clean slate
for isolating a single facet without unchecking the rest.
Searchable views (Catalog, Thinkers) build their chrome once (guarded by a
`data-built` flag) and only re-render the results container, so the search caret
survives typing.

## Search (`index.html`)

`searchTopics(index, query)` returns `{ tokens, scores, loose }`: a score per
matching topic, or `null` for a blank box. Two consumers read it through
`currentSearch()`, which remembers the last answer because `isTopicVisible()`
asks once per topic:

- `isTopicVisible()` only checks membership, so search still filters **every**
  view.
- `renderCatalogResults()` also sorts by score ("best match") while a search is
  active. `STATE.bestMatch` holds that choice apart from `STATE.cardsSort`, so
  clearing the box restores the browsing sort.

Why it is built this way:

- **Fields are scored, not concatenated.** `SEARCH_FIELDS` weighs name (100) >
  aliases (60) > key figures (40) > description (10), plus phrase and
  title-coverage bonuses. The exact title gets +1000, more than anything else can
  add up to. The earlier version searched one joined string and kept the
  browsing sort, so a topic could sit below the ones that mention it.
- **Aliases come from curated data.** `connects_to_raw` labels that resolve to a
  topic are what the rest of the vault calls it ("AI" → Machine Learning). A
  topic's *own* connection list is deliberately not searched: it would match
  every neighbour of what you typed.
- **Loose matching is a second pass**, run only when the strict one finds
  nothing, so typo tolerance never adds noise to a search that works.
- The index is built on the first search (~25 ms); a query then takes 2–6 ms.

The Thinkers box shares the word matching and the strict-then-loose passes
(`searchEntries()`), but not the field scoring: `searchNames()` only separates
names typed in full from partial matches, and ties keep the view's own order
(most topics first). It searches **all** thinkers and then drops those outside
the visible topics, so a name hidden by the filters is reported as hidden
instead of being "corrected" to someone else.

## Theming (`index.html`)

Two palettes, one set of rules. `:root` holds the light tokens and
`:root[data-theme="dark"]` overrides them; every rule below reads tokens, so
switching is a single attribute change on `<html>` and **never re-renders a
view** (the graph keeps its layout, lists keep their scroll position).

- **Resolution runs in a blocking `<head>` script**, before the stylesheet.
  The main script sits after `data.js` (~1 MB), so resolving there would flash
  the light palette. Order: saved `localStorage["rte:theme"]`, then
  `prefers-color-scheme`. The OS setting is followed live until a choice is
  saved.
- **Discipline and version accents are shared by both themes.** Only text mixed
  from them changes: `discInk()` reads `--disc-ink-mix` (80% light, 55% dark),
  because the light mix falls to about 3.3:1 on dark cards.
- **The graph is dark in both themes**, so `.force-graph` / `.graph-overlay`
  may keep literal colours. The only other exception is the white tick on
  `.mark-toggle.on`; `theme.test.mjs` fails on any other literal colour, and on
  a light token with no dark counterpart.

## Per-view semantics worth knowing

- **Roadmap** — v5 topics anchor the 10 phase columns via their firm
  `phase`. Every *other* version overlays via `likelyPhase`: the first
  number wins (`"3 or 7"` → Phase 3, regex `^\d+`), out-of-range phases are
  silently skipped. Overlay cards are dimmed (0.78) with a version-colored
  left stripe to read as "probable placement".
- **Disciplines** — driven by `discipline_phase`/`discipline_name` columns;
  subtitles are presentation copy in `parse.mjs` (`DISCIPLINE_SUBTITLES`),
  not CSV data. An unknown phase still renders (subtitle empty + parser
  warning).
- **Creators** — `parse.mjs` emits the ids of "people" topics as
  `payload.creators`, identified by `group_label` matching
  `… Individual Thinkers & Creators` (v7 Group A, v9 Group C, …). Derived
  from the data, not a version hardcode, so new creator cohorts join the
  Creators view automatically as long as they use that group label.
- **Detail panel / Hubs after symmetry** — with every edge stored both ways, an
  Outgoing/Incoming split would print the same topics twice, and Hubs'
  in-degree and out-degree tabs would rank identically. The panel shows one
  deduped **Connects to (N)** list (unresolved slots still trail it as faded
  chips) and Hubs offers **Connections** and **Bridge score**.
- **Graph link dedup** — `renderGraph` collapses `EDGES` to one line per
  unordered pair. Without it the symmetric data draws every relationship twice,
  stacking strokes (heavier than a single edge) and making `forceLink` apply
  its pull once per copy, which contracts the deliberately loose layout. 2483
  directed edges → 1218 drawn lines (as of v11, 2026-12-28).
- **Marked as worked on** — a binary toggle writes ids into
  `localStorage["rte:markedTopics"]` (Catalog cards in `index.html`; Cards view
  in `index.v0.html`), and the sage wash mirrors read-only elsewhere (Reader in
  the new app; Roadmap + Disciplines in v0). The key is shared across both apps.
  Topic ids are therefore a public, stable contract: they appear in URL hashes
  (`#view=…&topic=…`) and localStorage, so **never change the id slug scheme**
  without a migration.
- **Resizable rails** — the Catalog and Reader left rails are CSS-grid columns
  driven by the `--cat-rail-w` / `--reader-rail-w` variables, with a 6px
  `.rail-resizer` grid track between rail and content. One shared helper,
  `makeRailResizer(handle, container, railEl, cssVar, storageKey)`, restores the
  saved width up front, writes the dragged px into the CSS var (clamped to
  170…min(520, container−360)), and persists on release to
  `localStorage["rte:catRailW"]` / `["rte:readerRailW"]`. The drag guard keys off
  a `.dragging` class (not pointer capture). The Reader chrome is rebuilt every
  render, so its resizer is re-wired each `renderReader()`; the helper re-applies
  the saved width each time.
- **Storage is optional** — every `localStorage` read and write sits in its own
  `try`, because blocked site data makes even touching it throw. The app then
  works normally but forgets state on reload. `storage.test.mjs` fails on any
  unguarded access.
- **Adaptive graph labels** — to keep the Knowledge Graph readable, every node
  owns a (hidden) `<text>` whose visibility is gated by `node.labelMinK`, a
  per-render threshold from a degree ranking: the top `BASE_LABELS` (12) hubs
  are always shown, the long tail ramps `1.05 → 3.4`. The d3.zoom handler reveals
  labels whose `labelMinK ≤ k` and counter-scales font to `11/k` so labels stay a
  constant ~11px on screen; `:hover` and `.highlight` reveal individual labels via
  CSS. The looser force layout (size-aware charge, link distance 110 at strength
  0.3, collide pad 10, weak x/y centering) spreads nodes so the shown labels rarely
  collide.

## Workflows

```sh
node --test                  # parser, theme, storage + search tests (node:test, no deps, no package.json)
node parse.mjs               # CSV → data.js (prints per-version counts + ⚠ warnings)
open index.html              # run the app — file:// works; data ships as JS, not fetched CSV
```

`parse.mjs` hard-fails on missing required columns (schema drift) and prints
non-fatal `⚠` warnings for row-level oddities: duplicate ids, missing
id/name/version, non-numeric `phase`, `connects_to_ids` slots exceeding
`connects_to_raw`, unknown discipline phases. A clean run on the real CSV
prints zero warnings — the integration test enforces that, and it avoids
hardcoded row counts so future versions keep it green.

Two invariants the parser itself does **not** check are enforced by the
integration tests instead. Edges must reference known topics, and **every
connection must be mutual** — the symmetric closure is curated data, so a
hand-added one-way row would parse cleanly and silently break the detail
panel's single "Connects to" list, the Hubs "Connections" ranking, and the
graph's degree-based node sizing. That test names each offending pair and the
exact columns to append to, because the fix is always the same.

Four more integration tests guard batch additions, again because the parser
cannot see the failure: every record must have exactly the header's field
count (`csvToRecords` pads a short row with empty strings and ignores extras,
so a misaligned append ships values in the wrong columns), every id must start
with its version tag, within a version each group code must carry a single
`group_label` (it drives `laneOf()` in `index.html` and the Creators filter in
`parse.mjs`), and no unresolved connection may carry the exact name of a topic
that exists (it would render as a dead chip beside the real topic).

## Conventions that differ from the obvious

- Multi-value CSV cells are **pipe-separated** (values contain commas).
- `tier` falls back to `group_code` in the parser so v7 people rows (no tier
  of their own) still render "A".."E" in tier-interpolating views.
- Self-referencing connection slots are dropped silently (not counted as
  unresolved) — historical parity choice.
- The repo intentionally has **no package.json** — keep it dependency-free;
  `node:test` covers testing without npm.
- Per-day work logs live in `memory/YYYY-MM-DD.md`; prompts are appended to
  `PROMPT.md`.
