# Research Topics Explorer

> **Live demo:** `https://<github-username>.github.io/research-topics-explorer/` — replace `<github-username>` with the account that hosts this repo. See [Deployment](#deployment) below.

A static, no-server visualization tool for exploring 248 research topics across dataset versions v5–v11. The single source of truth is `research-topics.csv`; the original markdown files (`research-topics-v5/6/7.md`, `disciplines.md`) are kept as historical reference but are no longer read by any code.

The pipeline is **version-agnostic**: every version-dependent surface (filters, colors, stats, graph legend, roadmap overlay) derives from the versions actually present in the CSV, so adding v9/v10 rows requires no code changes — see [Adding a new version](#adding-a-new-version).

Open `index.html` directly in a browser — no install, no build, no dev server. The current app is **The Vault**, a light-editorial "Research Vault" with five interactive views over the same dataset. The previous six-view explorer is preserved verbatim at **`index.v0.html`** (open it directly; it reads the same `data.js`).

## Views

The visual encoding is **one accent colour per discipline** (the 10 thematic groupings); dataset version drops to a small secondary badge. The Knowledge Graph keeps its dark canvas in both themes — force graphs read best on dark.

| View            | What it shows                                                                                      |
|-----------------|----------------------------------------------------------------------------------------------------|
| Catalog         | The workhorse: searchable / sortable grid of every topic with discipline tag, figures, and link count. Left rail filters by **Version**, Discipline, Priority lane, and Progress — **drag the divider on the rail's right edge to widen it** (handy for the longer discipline names; width is remembered). **Reset filters** re-checks everything; **Unselect all** clears every box in one click so you can isolate a single facet. Sort by discipline, most connected, or A–Z; a search ranks by **best match** (see [Search](#search)). |
| Knowledge Graph | Force-directed constellation of all topics on a dark canvas. Node size = number of connections, node colour = discipline. One line per relationship (connections are mutual, so the two directed edges are collapsed). **Labels are adaptive** — only the top hubs are labelled at the default zoom; **zoom in to progressively reveal more**, and **hover** any node (or select it) to show its label. Overlay legend doubles as a clickable version filter. |
| Thinkers        | Key figures aggregated across topics (~1060 after filtering out non-name `key_figures` tokens — years, concept terms, quoted titles). Cards feature the people who thread through 2+ topics; search reveals everyone. A "profile" link jumps to a person's own topic node when one exists. |
| Reader          | Focused, one-discipline-at-a-time reading layout — a reading-path rail, the current phase's topics with figures, and an "up next" preview. |
| Hubs            | Top 30 topics by number of connections, or by cross-version/-discipline "bridge score" (carried over from the prior explorer). |

The slide-over side panel renders the selected topic's full markdown description, key figures, outgoing connections, and incoming references — every chip is clickable to navigate. Press <kbd>Esc</kbd> or the ✕ to close it.

Priority lanes (Start here / Foundations / Deep dives / Niche & emerging / Thinkers & texts) and per-topic discipline colours are **derived at boot** in `index.html` from `groupLabel` and the `disciplines` groupings respectively — no data-pipeline change.

### Search

The Catalog search box looks through topic names, key figures, descriptions, and the short names other topics link with.

- **The topic itself comes first**, ahead of topics that only mention it. While you search, results are sorted by **best match**; you can still pick another sort, and your usual one returns when the box is cleared.
- **Type it plainly.** Accents, case, punctuation and "&" / "and" don't matter (`godel`, `mc escher`, `goodharts law`), and neither does word order. Every word you type has to match.
- **Words match from their start**, so `art` finds "Art" and "Artificial" but not "particular".
- **Short names work**: initials (`llm`) and the labels used in other topics' connections (`ai`, `hci`, `geb`).
- **Typos are forgiven**, but only when nothing matches exactly. The count then reads "no exact match · showing N similar".
- Matching words are highlighted, and a card quotes the passage that matched when the match isn't already visible on it. If your filters are hiding matches, the count says how many.

The search also narrows the other views, as the filters do.

The **Thinkers** search box follows the same rules for people's names: `godel`, `hla hart` and `nietzche` all find the right person. Names you type in full come first, so `kant` puts Kant before Kantorovich. Many key figures are listed by surname only, so search for `turing` rather than `alan turing`.

### Mark topics as worked on

Each card in the **Catalog** view has a small `✓` toggle. Click it to mark the topic as **Done** (worked on); the card picks up a soft sage wash and the header progress meter (`X done · total`) ticks up. The same wash mirrors on the matching row in **Reader**, so your progress reads at a glance. State is persisted in `localStorage` under the key `rte:markedTopics` (a JSON array of topic ids), shared with `index.v0.html` — clearing site data resets it.

### Dark mode

The sun / moon button at the right of the header switches between the light and dark themes. Until you use it, the app follows your operating system's setting, including changes made while the page is open. Once you click it, your choice is saved in `localStorage` under `rte:theme` (`"light"` or `"dark"`) and wins from then on; clearing site data goes back to following the system. `index.v0.html` is dark-only and ignores this setting.

## Quick start

```sh
# Open the app — no server needed
open index.html
```

That's it.

## Deployment

The app is fully static (no build step, no server, no API), so it deploys to **GitHub Pages** as-is from the `main` branch.

### One-time setup

1. Push this repository to GitHub (any name; the URL pattern below assumes `research-topics-explorer`).
2. In the repo on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set:
   - **Source:** *Deploy from a branch*
   - **Branch:** `main` &nbsp;/&nbsp; folder `/ (root)`
4. **Save.** The first build runs in ~30–60 seconds.

The site will be served at:

```
https://<github-username>.github.io/<repo-name>/
```

### Subsequent deploys

Every push to `main` republishes automatically. There is no build pipeline to wait on — Pages simply serves the files at the publish root.

### Notes

- A zero-byte `.nojekyll` file at the repo root tells Pages to **skip Jekyll processing** and serve files verbatim. It's already committed; do not delete it.
- All asset references in [index.html](index.html) are relative (`data.js`) or absolute `https://` CDN URLs (`d3@7`, `marked@13`), so the app works unmodified at the project-page subpath. No `<base>` tag or rewrites needed.
- Pages has **no Node runtime**. If you edit `research-topics.csv`, regenerate `data.js` locally (`node parse.mjs`) and **commit the updated `data.js`** along with your CSV changes — otherwise the deployed site will be out of sync.
- The default `https://*.github.io` domain serves over HTTPS, so the CDN scripts won't trigger mixed-content warnings.

## Regenerating the data

The dataset lives in `research-topics.csv` (one row per topic) and is pre-processed into `data.js` because browsers block `fetch()` on `file://` URLs. If you edit the CSV, regenerate with:

```sh
node parse.mjs
```

Output:

```
✓ data.js written
  topics: 248 (v5=56, v6=32, v7=66, v8=18, v9=32, v10=34, v11=10)
  edges: 2483 resolved, 53 unresolved connection slots
  disciplines: 10
  creators: 40
```

The parser:
- Reads `research-topics.csv` (RFC 4180; multi-value cells like `key_figures` are pipe-separated)
- Fails loudly if a required column is missing, and prints `⚠` warnings for row-level problems (duplicate ids, non-numeric `phase`, misaligned connection slots, unknown discipline phases) without blocking generation
- Builds edges from `connects_to_ids`, which is positionally aligned with `connects_to_raw` — an empty slot means that connection never resolved to a topic
- Groups topics into the 10 thematic discipline columns via `discipline_phase` / `discipline_name`
- Computes in/out degree per topic and per-version counts (derived from the data, not a hardcoded version list)
- Marks "creator" topics for the Creators view by `group_label` (any group labeled `… Individual Thinkers & Creators`), so creators across versions (v7 Group A, v9 Group C) are picked up without a hardcoded version

### Tests

Four suites (`node:test`, no dependencies):

```sh
node --test
```

`theme.test.mjs` covers dark mode: which theme the page starts in, that both palettes define the same colour tokens, that no CSS rule outside the graph hardcodes a colour, and that dark text meets WCAG AA contrast.

`search.test.mjs` covers the Catalog and Thinkers search: ranking, matching rules, typo fallback and highlighting on small samples, plus checks over the real data — every topic must come first when its title is typed exactly or without accents and punctuation, and every thinker must be found by their plainly typed name.

`storage.test.mjs` checks that the app still renders when the browser blocks `localStorage` (progress, sidebar widths and theme then last only until reload).

`parse.test.mjs` covers the parser. It checks the CSV grammar, the payload transform (including unknown future versions like v9/v10 flowing through untouched — the regression that once made new versions invisible), validation warnings, and structural invariants against the real CSV — including that **every connection is mutual**, since a one-way row parses cleanly but breaks the views that assume symmetry. A failure names each offending pair and the columns to fix. Four more guards catch the usual mistakes when appending a batch of rows: every record has exactly the header's field count (the parser silently pads a short row), every id starts with its version tag, within a version each group code carries a single group label (lanes and the Creators view key on that label), and no faded chip carries the exact name of a topic that exists. `parse.mjs` is import-safe: importing it never rewrites `data.js`; only `node parse.mjs` does.

### Adding a new version

1. Append rows to `research-topics.csv` with a new `version` tag (e.g. `v9`), ids like `v9-topic-name`, and `source_file`/`source_date` filled in. Give each row a `discipline_phase`/`discipline_name` (Disciplines view) and a `likely_phase` (Roadmap overlay placement — `"3"` or `"3 or 7"`, first number wins).
2. Run `node parse.mjs` and commit both files.
3. *(Optional)* Hand-pick an accent color by adding `--accent-v9: #…;` to the `:root` block in `index.html`. Without one, the app generates a deterministic fallback hue at boot, so this is purely cosmetic.

Nothing else: filters, stats, legend, badges, hub bars, and the roadmap pick the new version up from the data. To make a group of people show up in the **Creators** view, label their group `… Individual Thinkers & Creators` (the Creators filter matches on that label, not a version).

The **v9** batch follows this pattern: 32 topics in five groups — A *Disciplines & Fields*, B *Cross-Cutting Concepts & Lenses* (e.g. Scaling Laws, Recursion), C *Individual Thinkers & Creators*, D *Non-Western & Comparative Knowledge Systems*, E *Seminal Books & Texts*. Only Groups A and B carry a `likely_phase` (Roadmap overlay); people, traditions, and books stay off the roadmap like v7.

The **v10** batch reuses the same five groups: 34 topics — 23 *Disciplines & Fields* (e.g. Software Architecture, Large Language Models & Transformers, Art History, Military Strategy), 3 *Lenses* (Analogy & Structure-Mapping, Goodhart's Law, Modularity & Near-Decomposability), 1 thinker (Herbert Simon), 5 non-Western knowledge systems (e.g. Polynesian Wayfinding, Andean Khipu), and 2 books (*The Structure of Scientific Revolutions*, *The Death and Life of Great American Cities*). Every v10 connection resolves to a topic in this dataset and is mirrored by a back-link on the target row (214 back-links across 128 existing rows). A follow-up pass resolved the 36 older faded chips that name a v10 topic (`software architecture`, `design`, `physics`, `organizational design`, …), adding 18 new relationships with their back-links. v10 has a hand-picked accent (`--accent-v10`, olive).

The **v11** batch is ten *Disciplines & Fields* topics that older rows had long pointed at: Algorithmic Art & Creative Coding, Architecture, Economics, Evolution, Filmmaking Techniques, Genetic Algorithms & Genetic Programming, Music Theory, Probability, Relativity, and Theory of Computation. All ten are also written up in the knowledge base. Adding them turned 107 faded chips into links, and another 48 back-links were appended to existing rows. v11 has a hand-picked accent (`--accent-v11`, brick).

About 2% of raw connection strings (53 of 2536 slots) have no resolved target. Most of those (40) name a topic that is written up in the separate knowledge base ([digster/knowledge](https://github.com/digster/knowledge)) but not listed here; the other 13 reference broad fields ("biology", "geology") with no single topic to point at. Labels that named an existing topic under another phrasing (`dsp`, `borges`, `geometry & topology`, …) have all been resolved — see LEARNINGS.md. Those still appear in the side panel as faded chips. To add or fix a connection, edit the `connects_to_ids` slot for that row in the CSV.

Connections are **mutual**: every edge is stored in both directions, so a topic's row names everything that names it back. When you add a connection, **add the back-link on the target row too** — nothing derives it at runtime. Append to `connects_to_raw` *and* `connects_to_ids` together; if the target's `connects_to_ids` is shorter than its `connects_to_raw`, pad it with empty slots first or the new id will pair with the wrong label.

A row may name the same topic through two different raw labels (`"AI"` and `"machine learning"` both resolve to Machine Learning). That is one relationship with two authored phrasings — the CSV keeps both, and the app dedupes by target when counting, listing, and drawing edges.

## Architecture

```
research-topics-explorer/
├── research-topics.csv       # source of truth (topics, connections, disciplines)
├── parse.mjs                 # Node parser: research-topics.csv → data.js (import-safe)
├── parse.test.mjs            # parser test suite
├── theme.test.mjs            # light/dark theme test suite
├── storage.test.mjs          # blocked-localStorage test suite
├── search.test.mjs           # Catalog + Thinkers search test suite — node --test runs all four
├── data.js                   # generated, sets window.RESEARCH_DATA
├── index.html                # current single-file app — "The Vault" (5 views, light + dark themes)
├── index.v0.html             # previous single-file explorer (6 views) — kept, reads the same data.js
├── ARCHITECTURE.md           # big-picture data flow + project conventions
├── research-topics-v5.md     # historical source (no longer parsed)
├── research-topics-v6.md     # historical source (no longer parsed)
├── research-topics-v7.md     # historical source (no longer parsed)
├── disciplines.md            # historical overlay (no longer parsed)
├── memory/                   # per-day work logs (per repo CLAUDE.md convention)
└── README.md
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the data-flow details and the version-agnostic conventions.

External libs are loaded from `cdn.jsdelivr.net`:
- `d3@7` for the force graph + bar charts
- `marked@13` for rendering description markdown in the side panel

No npm, no package.json, no node_modules.

## URL deep-linking

Selecting a topic or switching views updates the hash:

```
index.html#view=reader&topic=v5-information-theory
```

Views are `catalog` · `graph` · `thinkers` · `reader` · `hubs`. Reload-safe and bookmarkable.

## Keyboard / mouse

- **Click** any node, card, or chip to open it in the side panel
- **Drag** graph nodes to rearrange; click empty space to clear highlight
- **Scroll** to zoom the graph; **freeze layout** locks the simulation
- **Hover** a graph node to reveal its label; **zoom in** reveals more labels (top hubs are always shown)
- **Drag the divider** on the right edge of the Catalog / Reader left rail to resize it (width is persisted)
- **Search** ranks by best match across names, key figures, descriptions and short names — see [Search](#search)
- Filter checkboxes (version / discipline / priority lane / progress) are **faceted** — an unchecked group imposes no constraint, so they compose with one another and with search. **Reset filters** re-checks everything; **Unselect all** empties every box so a single facet can be isolated in one click

## Known limitations

- Browsers (Chrome, Safari) cannot `fetch()` from `file://` — that's why the data ships as `data.js`, not `data.csv`
- Connections are only as good as the `connects_to_ids` column in the CSV; unresolved slots render as faded chips
- Force layout for ~200 nodes can take a few seconds to settle on first load

## License

MIT — see `LICENSE`.
