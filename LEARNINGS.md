# Learnings

Non-obvious things about this codebase, learned the hard way. Read before
editing the data pipeline.

## `research-topics.csv` has mixed line endings

The **header row and almost every v5–v8 record are CRLF-terminated**
(`…,source_date\r\n`), while the **v9 to v11 records end with a bare `\n`**
(as does the file's final record). Corrected 2026-12-06: this note used to say
most records were LF; it is the other way round, about 172 CRLF lines to the
LF-terminated recent cohorts.

Consequences when appending or rewriting rows with a script:

- Splitting the header on `,` without stripping the trailing `\r` yields a
  last column literally named `"source_date\r"`. A row object keyed by the
  *clean* name then silently fails to match, and — if you emit fields by
  iterating the header — you write a **short or misaligned row**. Always
  `.replace(/\r$/, "")` the header line before splitting it.
- `parse.mjs` itself is immune: its character loop drops `\r` outright
  (`else if (c !== "\r") field += c;`), so a misaligned row will parse
  *cleanly* and produce a wrong `data.js` with **zero warnings**. The parser
  will not catch this for you.
- Append new records with `\n`, not `\r\n`, to match the v9/v10 rows and keep
  the diff a clean one-line-per-row addition.

A cheap guard that catches the whole class of problem: build the row as an
object, then assert the header's column set and the object's key set match
**exactly** (no missing, no extra) before serializing in header order. The
test suite now backs this up: *"every CSV record has exactly as many fields
as the header"* fails on a short or long row and names it.

## Editing the CSV is always a two-file change

`data.js` is a committed generated artifact because GitHub Pages has no Node
runtime. Any CSV edit must be followed by `node parse.mjs`, and **both** files
committed. Editing the CSV alone changes nothing in the browser; editing
`data.js` by hand is overwritten on the next parse.

## `connects_to_raw` / `connects_to_ids` are positionally aligned

Slot *N* of one pairs with slot *N* of the other; an empty id slot is a
deliberate "never resolved to a topic" marker and renders as a faded chip.
The parser only warns when `connects_to_ids` has **more** slots than
`connects_to_raw` — a *shorter* ids list is silently treated as trailing
unresolved slots, so a dropped pipe quietly turns real links into faded
chips. Build the two lists from one array of pairs rather than typing two
parallel strings.

## The connection graph is symmetric — keep it that way

As of 2026-09-14 every relationship is stored in **both** rows (the symmetric
closure added 666 back-links across 115 of 204 rows). Nothing derives
reciprocity at runtime, so a new one-way edge silently breaks the invariant.

**Rule: when you add a connection, add the back-link on the target row too.**

Two traps when writing the back-link:

- Append to `connects_to_raw` **and** `connects_to_ids` in the same operation.
  If the target's ids list is shorter than its raw list (trailing unresolved
  slots), **pad the ids with empty slots first** — otherwise the new id lands
  in a slot belonging to an earlier raw label and silently mislabels the edge.
- Don't re-serialize the whole CSV to make a small edit. Locate the exact
  serialized `connects_to_raw,connects_to_ids` pair for the row, assert it
  occurs **exactly once**, and swap it. A full rewrite normalizes quoting and
  line endings across all 200+ rows and buries the real change in the diff.

**This is enforced by a test.** `node --test parse.test.mjs` includes
*"integration: every connection in the real CSV is mutual"*, which fails with
the offending pairs and the exact columns to append to. If you are editing
connections, run the suite before committing — the parser itself will not catch
a one-way row, since it is valid CSV that produces a warning-free `data.js`.

## Degree: count distinct neighbours, never in + out

Because the graph is symmetric, `inDegree` and `outDegree` (emitted by
`parse.mjs`) are the **same number**, so the old `inDegree + outDegree` idiom
double-counts every topic. Worse, both count **slots, not distinct targets**,
and 39 rows name one topic through two raw labels ("AI" *and* "machine
learning" both resolve to Machine Learning) — one relationship, two slots
(47 extra slots in all; it was 12 before the two chip-resolve passes of
2026-12-06).

`index.html` therefore derives `NEIGHBOURS` / `DEGREE` at boot (distinct
neighbours per topic) and every view that ranks or sizes by connectedness reads
it. Don't reach for `t.inDegree` / `t.outDegree` in view code. The Hubs view is
the deliberate exception: it honours the version filter, so it recomputes
neighbours against the visible set.

## Symmetric data means the graph must dedupe its links

`renderGraph` collapses `EDGES` to one line per unordered pair. Skip that and
every relationship is drawn **twice**: the stacked strokes read heavier than a
single edge, and `d3.forceLink` applies its pull once per copy, contracting the
layout that was deliberately loosened (distance 110, strength 0.3) to spread
the hub cluster. As of v11, 2483 directed edges → **1218** drawn lines (2167 →
1060 before v11, 2002 → 995 when v10 was added, 1520 → 754 before v10).

Note the dedup also absorbs the 47 duplicate-target slots, which is why the
line count is `(edges − 47) / 2` rather than `edges / 2`. To check a change,
count unordered `source|target` pairs in `DATA.edges` and compare with the
graph's `line` elements.

## Each version cohort has its own field dialect

Don't copy a row's shape from an arbitrary neighbour — copy from a row in the
**same version and group**. For example v9 Groups A/B leave `tier`, `phase`,
`phase_rationale`, and `primary_source` empty and place topics via
`likely_phase` (the Roadmap dims these as "probable placement"); `tier` empty
is safe only because the parser falls back to `group_code`. v9 Groups C/D/E
(people, traditions, books) carry `primary_source` and stay off the roadmap
entirely.

## A version tag is a UI facet, not just a label

Adding a row under a brand-new version tag (`v10`) is free code-wise — the
pipeline and app derive the version list from the data — but it *does* add a
new badge colour, stats-bar entry, graph legend chip, and filter checkbox for
however few rows carry it. Prefer extending the latest cohort for one-off
topic additions; reserve a new tag for an actual batch.

## Shared filter state spans every view

`isTopicVisible()` / `visibleTopics()` back all views, so a leftover Catalog
**search string** also empties the Knowledge Graph and Thinkers. When
verifying in-browser, clear the search (and `STATE.selectedId`, which
re-highlights and dims the graph on render) before concluding a view is
broken.

## Search: substring matching is noisy in this dataset

Descriptions are dense prose that name-drops other topics, so a plain
`includes()` matches far too much: `art` hit 106 of 238 topics ("p**art**icular"),
`ai` hit 133 ("ch**ai**n"), and `geb` hit 8, none of them *Gödel, Escher, Bach*
(they were "al**geb**ra"). Match from the start of a word, and rank by field.

- About 20 topics are named in full inside another topic's description. Any
  title search needs ranking, not just filtering.
- Names carry accents and punctuation nobody types (`Pāṇini`, `M.C. Escher`,
  `Goodhart's Law`). Compare folded words, never raw strings.
- Typo tolerance on short words is noise. Letting a typo match the *beginning*
  of a word made `marx` find 28 topics and 26 people (anything starting "mar").
  Under 6 letters, compare against the whole word only.
- Key figures are often surnames only ("Turing", "Wiener"), so a full name like
  `alan turing` finds nobody. That is the data, not the search.
- When tuning weights, run `search.test.mjs`: it checks every real title.
- In tests, arrays built inside `vm` fail `deepEqual` with "same structure but
  not reference-equal". Copy them with `Array.from` / spread first.

## Theme colours: use tokens, and mix inside CSS

Colours computed in JS and written inline (`discTint` / `discInk`) only follow
a theme switch if they resolve through `var(--…)`. A hex value computed at
render time would stay stuck until the next re-render, and switching themes
deliberately does not re-render.

## One unguarded `localStorage` read can blank a view

Views build their HTML and wire it up in one pass, so an exception halfway
leaves the rest unrendered. With site data blocked, touching `localStorage`
throws, and restoring a saved rail width once emptied both the Catalog and the
Reader. Wrap reads as well as writes.

To reproduce it in Playwright, set `cookies: 2` under
`profile.default_content_setting_values` in the profile's `Preferences` and
launch the **full** Chromium; the headless shell ignores that setting. Check
that `localStorage` really throws before trusting the result.

## Faded chips are mostly not gaps — most name topics in `digster/knowledge`

> **Updated 2026-12-28.** This dataset is no longer purely the backlog: the user
> asked for ten written-up topics to be added as v11 (see "Ten knowledge-base
> topics were added as v11" below). **53** slots stay faded: 40 knowledge-repo
> pointers + 13 broad fields. The counts below are the 2026-12-06 record.

The topics here were the ones **not yet written up** in the knowledge base
(<https://github.com/digster/knowledge>, the rendered mirror of the Obsidian
`knowledge` folder). Topics that already live there were deliberately left out
of this dataset (the v6 source note says so outright), but connection labels
still name them. So an unresolved slot is *not* evidence of a missing topic.

Measured on 2026-12-06 (before v10), the 263 unresolved slots split three
ways, as below. Two resolve passes later the same day, **160 remain: 147
knowledge-repo pointers + 13 broad fields**, and the "already in this CSV"
bucket is empty (see the two subsections below). The 147 vs 143 is a
re-measure label by label in context, not new data.

- **143 point into the knowledge repo** — `architecture`, `evolution`,
  `economics`, … (now v11 topics), and `christopher alexander`, `ddia`,
  `greek philosophy`, `information retrieval`, … (still faded). The latter are
  finished work, not gaps. Don't propose them as new topics; add one only if
  the user asks for it.
- **65 name a topic that already exists in this CSV** under another label
  (`dsp`, `cryptography`, `psychoacoustics`, `borges`, …). A curation fix:
  fill the `connects_to_ids` slot and add the back-link. *Done — 67 slots on
  re-measure; see "Aliases of existing topics were resolved" below.*
- **55 are in neither.** Only these suggest a missing topic — `software
  architecture`, `design` / `industrial design`, `physics`, `organizational
  design`, `philosophy of language`, …

Before suggesting topics, list the folder names under `docs/` in the knowledge
repo and exclude them. Two more exclusions:

- **15 v5 topics exist in both places** (Cybernetics, Complex Systems, Systems
  Thinking, Game Theory, …) — written up since they were listed here.
- **20 topics were pruned on purpose** in June 2026 (mostly crafts and niche
  arts: Luthiery, Ceramics, Comics, Oulipo, Tuning Systems, …). They survive
  only in `research-topics.csv.old.csv`; don't re-propose them.

### 36 "neither" chips were resolved to v10 topics

v10 added topics that 36 of the 55 "in neither" slots name — `software
architecture` (9), `design` (5), `physics` (5), `organizational design` (4),
`philosophy of language`, `art history`, `industrial design`, `bounded
rationality`, `craft practice`, … They were left alone when v10 was added (so
that change only appended rows and back-links) and resolved in a separate pass
the same day: each slot's id was filled **in place**, raw labels unchanged.

- **18 slots were new relationships.** Each got a back-link on the v10 row
  (Software Architecture 6, Design Theory 7, Classical Mechanics 3,
  Organizational Design 2) — the only rows that grew.
- **18 slots already had a link through v10's own back-links.** Filling them
  just adds a second label for the same target, which the app dedupes (see the
  degree section). That is why duplicate-target slots went 12 → 30 while the
  graph gained only 18 lines.
- **Generic labels were mapped by context.** `design` → Design Theory &
  Industrial Design; `physics` → Classical Mechanics & Electromagnetism, except
  on Quantum Computing, where it points at *Quantum Mechanics (as physics)*
  (v7) — the physics that row actually means.

### Aliases of existing topics were resolved (67 slots)

A second pass the same day filled every slot whose label names a topic that is
already in this CSV under another phrasing: `dsp` ×10 (incl. `DSP (v5)`, `DSP
(image processing)`), `geometry & topology` / `topology` ×6, `rhetoric &
narrative` / `narrative (v5)` ×5, `notation systems` / `writing systems &
notation` ×4, `psychoacoustics` ×4, `memory & mnemonics` ×3, `cryptography` ×3,
`logic & formal semantics` ×3, people and books by short name (`borges`,
`escher`, `xenakis`, `minsky`, `SICP (Group B)`, `GEB (Group B)`), and one-offs
(`chemistry`, `fluid dynamics`, `epidemiology`, `graphic design`, …).

- **50 new relationships, 17 second labels.** 44 back-links were appended to
  the targets; the other 6 new relationships were three pairs that resolved
  each other in the same pass (DSP ↔ Computer Graphics, DSP ↔ Musical
  Acoustics, Escher ↔ GEB), so neither side needed a tail slot. Compute
  back-links **after** all fills, or you'll append duplicates for such pairs.
- **Suffixes are source-note pointers.** `(v5)`, `(v6)`, `(Group B)`,
  `(below)` refer to where the topic sat in the original notes. Strip them to
  find the target, but confirm it exists here. One judgement call:
  `Stewart Brand (Group B)` on *Finite and Infinite Games* → *How Buildings
  Learn* — Group B is "Specific Books & Seminal Texts" and that is Brand's only
  entry in it.
- **Context beats string match.** `multi-agent simulation` (on Artificial Life
  it means MiroFish), `distributed systems` (DDIA), `generative art`
  (Algorithmic Art & Creative Coding), `economics (energy flows)` and
  `architecture (acoustic space)` all point into the knowledge repo and stayed
  faded. The last three resolve to v11 topics since 2026-12-28. `developmental biology` sits on the Evo-Devo row itself, so resolving
  it would be a self-link.

The **13** slots still in neither are broad fields or one-offs with no single
topic to point at: `biology`, `psychology`, `nlp`, `computer science`,
`numerical methods`, `geology`, `education`, `life sciences`, `nanotechnology`,
`survival skills`, `observation as method`, `all scientific domains`,
`developmental biology`. Leave them faded unless a topic for one is added.

### Ten knowledge-base topics were added as v11 (107 slots)

At the user's request, Algorithmic Art & Creative Coding, Architecture,
Economics, Evolution, Filmmaking Techniques, Genetic Algorithms & Genetic
Programming, Music Theory, Probability, Relativity and Theory of Computation
were added even though the knowledge repo covers them.

- **When a new topic already has faded chips, fill those slots in place.**
  Appending a back-link instead would show the topic twice on that row, once
  live and once dead. The test *"no unresolved connection names an existing
  topic"* catches exact names; aliases such as `computation theory` → Theory of
  Computation, `generative art` → Algorithmic Art and `filmmaking` → Filmmaking
  Techniques still need a look by eye.
- **A filled chip is a relationship, so the new row must link back.** That is
  why Architecture arrives with 29 links and Economics and Evolution with 22.
- 107 slots filled, 48 back-links appended, 115 existing rows edited. Rows that
  only needed a fill did not grow.

## Adding a batch of rows (how v10 was done)

v10 added 34 rows plus 214 back-links spread over 128 existing rows. What made
that safe, and is worth repeating for the next batch:

- **Author links as target ids only**, and derive each raw label from the
  target's `name`. A label can then never disagree with the id it pairs with.
- **Edit existing rows by byte offset, not by substring search.** A tokenizer
  that records each field's `[start, end)` lets you splice just the
  `connects_to_raw` / `connects_to_ids` cells (adjacent columns) from the end of
  the file backwards. Quoting, CRLF endings, and multi-line descriptions around
  them are untouched by construction; preserve the cell's original quoting.
- **Verify against a backup, field by field**: every non-connection field of
  every old row identical, every old slot still in its position, appended ids
  all from the new batch. Then `git diff --numstat` should read exactly
  `+(edited rows + new rows) / −(edited rows)` — 162/128 for v10.
- **Follow the newest cohort's link style.** v8–v10 rows link only to topics
  that exist in this dataset; the v5–v7 habit of naming broad fields (and
  knowledge-repo topics) as unresolved labels was not continued, so v10 added
  no faded chips.
- The four batch-guard tests (field count, version-prefixed ids, one label per
  version/group, no faded chip naming an existing topic) plus the mutual-connection test cover the mistakes a batch
  script is most likely to make. Run `node --test parse.test.mjs` before
  committing.
