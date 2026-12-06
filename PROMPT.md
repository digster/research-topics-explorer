# Prompt log

## 2026-04-17

> Create interesting visualizations and data exploration tools for exploring the research topics from the MD files. Make sure we don't need to run a server for this.

## 2026-04-18

> In creators, the black text on black background is not visible. (with screenshot of the Creators tab showing invisible node labels)

## 2026-04-23

> Add a new page with disciplines categorizing the topics similar to the screenshot (screenshot for example only). The screenshot showed a 3-column layout with "PHASE 1 — The Meta-Frameworks", "PHASE 2 — Structure & Connection", "PHASE 3 — Mind & Perception" each containing numbered research topics and a "SUGGESTED V6 ADDITIONS" section.

## 2026-04-26

> Prepare this repo to be deployed as a GitHub site.

## 2026-04-27

> Allow me to mark the disciplines that I've worked on, on the cards page. The cards which are marked should have a pastel colored background(suggest a color). This card background color should reflect on the cards page, roadmap and disciplines page.

## 2026-06-09

> Create a csv based schema which will be a superset of the three MD files. Then plan to migrate the data to this csv file. This file will be used as the database for the research topics exploration. Do not change anything else in the repo.

## 2026-06-10

> The parse tool is not able to handle new additions to the csv file. For example, the v8 entries added(also foolproof it for the future). Also the horizontal scrolling in the roadmap section through the bottom scroll bar is not ideal. Suggest a solution.
> *(Follow-up during planning: roadmap scrolling concern withdrawn — shift+wheel suffices. v8 should appear on the Roadmap as an overlay like v6.)*

## 2026-06-11

> Can you think of better UI ideas to explore the topics? Don't change anything yet. Just show me visually.
> *(Ideation only — visual mockups shown in chat, no app changes made.)*

## 2026-06-12

> Based on the research-topics.csv file, think of new topics that don't necessarily have to fit in the current framework.
> *(Ideation only — proposed new topics in chat across three registers: discipline-shaped gaps, new node-types, and implied people/books. No CSV or app changes made.)*

> Update the csv with the following topics (also make sure to work on the latest csv as I have removed some old topics) — [31 topics: Scaling Laws & Allometry, Chemistry/Reaction Networks, Cryptography & Coding Theory, Sociology & Social Network Analysis, Actor-Network Theory & STS, Ritual as Coordination Technology, Energy Systems/Infrastructure, Recursion & Self-Reference, Peirce, Leibniz, Poincaré, Mandelbrot, J.J. Gibson, Saussure, Baudrillard, McLuhan, Foucault, Deleuze, Lévi-Strauss, Maturana & Varela, Stafford Beer, Tufte, Margulis, Pāṇini & Generative Grammar, I Ching as combinatorial system, Ubuntu, Joseph Needham, Navya-Nyāya, The Glass Bead Game (book), Metaphors We Live By (book), A Thousand Plateaus (book)].
> *(Added all 31 as a new **v9** batch in 5 groups; generalized the Creators view to be label-based so v9 people are first-class creators; rich v9↔v9 cross-linking. Regenerated data.js → 203 topics. Asked two clarifying questions first; both answered "recommended" option.)*

## 2026-06-13

> I have attached some new design wireframes that I came up with in claude design. Rename the current index.html file to index.v0.html and then implement the new designs in a new index file. Do not copy the colors, themes and designs from the wireframes as is, just use them as a reference. Also fill in any missing information if you think it's essential. The worked on toggle feature should remain. First show me the design that you plan to implement and then start working once I give the approval. (4 wireframes attached: Constellation graph, Reader, Thinkers, Catalog.)
> *(Clarified scope across the plan: theme = "light editorial vault"; build only the **four views with screenshots** — Knowledge Graph, Catalog, Thinkers, Reader — **plus Hubs** carried over from the current app (5 total); Phase Path + Priority Board dropped (never designed); keep the **binary** worked-on toggle (not the 3-state shown in the wireframe); restore the **version filter**. Built a fresh `index.html` (old → `index.v0.html`), no data-pipeline edits — discipline colour / priority lane / thinker index all derived at boot. Verified all 5 views in-browser; parser tests 20/20.)*

## 2026-06-14

> The titles in the sidebar are getting cut, allow adjusting the sidebar width by dragging. The knowledge graph is looking too crowded, think of a solution. (2 screenshots attached: Catalog with truncated discipline labels, Knowledge Graph with overlapping labels.)
> *(Chose, via clarifying questions: graph fix = **adaptive labels by zoom** (top hubs at base zoom, more on zoom-in, hover/select reveals any) on a looser force layout; resizer applied to **both** Catalog and Reader left rails. Added a draggable 6px grid-track divider + shared `makeRailResizer` helper persisting width to `rte:catRailW` / `rte:readerRailW`; rank-based `labelMinK` (16 hubs always shown) + zoom-driven reveal with `11/k` counter-scaled font. Verified in-browser: no clipped labels at widened rail, width persists across reload + Reader phase nav, graph shows 16 labels at base zoom → 203 at max zoom, click-highlight + version-filter rebuild clean, no console errors.)*

## 2026-06-16

> When trying to select a single filter, it becomes tedious as one has to unselect all the filters manually, one by one. Add an unselect all button below the reset filters button so that all the filters can be unchecked at once. (Screenshot of the Catalog rail attached; during planning the user asked to place the button **above** Reset filters instead.)
> *(Added an **Unselect all** button above **Reset filters** in the Catalog rail. To make it actually useful, unified all four filter groups onto **faceted** semantics in `isTopicVisible` — each `STATE` Set holds the checked boxes and an empty group = "no constraint" (shows all). Verification caught that a first naive pass (strict literal AND, empty = nothing) made the feature useless — checking one discipline showed 0 because the other now-empty groups matched nothing; corrected to the `size > 0` guarded faceted model. Reset = full Sets (all checked); Unselect all = empty Sets (all unchecked, full catalog stays visible, search text left intact). Verified in-browser: default 203/all-checked → Unselect all clears every box yet still shows 203 → check only "Design & Making" → 32, only that discipline → Reset re-checks all + clears search; graph version-chip toggle still filters (406→294 circles on v5 off); no console errors.)*

## 2026-09-14

> add a new topic for critical theory in the research-topics.csv file.
> *(Added **Critical Theory & the Frankfurt School** as `v9-critical-theory-and-the-frankfurt-school` — filed under the existing **v9 / Group A — Disciplines & Fields** cohort as `id_code` **A7**, discipline **5 Culture, History & Worldview**, `likely_phase` 5, rather than minting a `v10` tag for one row (a new version would add a whole colour/badge/filter facet for a single topic). Followed the v9 Group A field dialect: `tier`/`phase`/`phase_rationale`/`primary_source` left empty (parser falls back to `group_code` for tier). 7 key figures (Adorno, Horkheimer, Benjamin, Marcuse, Habermas, Gramsci, Fraser) and 10 connections — **all 10 resolved**, no faded chips. Regenerated `data.js` → 204 topics / 844 edges. Hit a CSV gotcha: the file has a **CRLF header** but LF-terminated records, so a naive header split produced `source_date\r` and would have misaligned the row — appended LF to match the surrounding records. Verified in-browser (Catalog card, detail panel, 10 graph edges, all 7 figures in Thinkers, deep-link hash) with no console errors; tests 20/20 incl. the zero-warnings integration test. Docs: README counts, ARCHITECTURE thinker count, new LEARNINGS.md, PROMPT, memory.)*

> Reciprocal links should always be updated when required.
> *(Established as a standing curation rule. Added the back-link to Critical Theory on all **10** target rows — Media Theory, Foucault, Political Philosophy, Semiotics, Aesthetics, Attention Economy, Sociology, ANT/STS, History & Philosophy of Science, Epistemology — so the panel now reads `in 10 · out 10` with a populated *Incoming — referenced by (10)* list. Edited surgically (locate each row's exact serialized `connects_to_raw,connects_to_ids` pair, assert a single match, swap) rather than re-serializing the CSV, so the diff is 10 changed lines and nothing else; verified against `git show HEAD` that **only** the two connection columns moved and every pre-existing slot pairing survived. Regenerated `data.js` → 854 edges (+10), zero warnings, tests 20/20. Context surfaced: the dataset was only **19% reciprocated** overall (160/844) before this — the rule is now documented in README, ARCHITECTURE, and LEARNINGS, but the ~674 pre-existing one-way edges were left alone as a separate cleanup.)*

> Okay, work on the one way edges.
> *(Took the **symmetric closure** of the connection graph: **666 back-links added across 115 of 204 rows**, 854 → 1520 directed edges, **0 one-way edges** remaining. Asked two clarifying questions first (full vs selective vs runtime symmetry; and what to do with the UI built on direction) — both answered with the recommended option. Because connections are now undirected, simplified the three surfaces that assumed direction: the detail panel's Outgoing/Incoming split collapsed into one deduped **Connects to (N)** list (also drops an O(n²) scan per render), the `in N · out N` badge became `N connections`, and the Hubs view's identical In-degree/Out-degree tabs merged into **Connections** (Bridge score kept). Added a boot-time `NEIGHBOURS`/`DEGREE` map — distinct neighbours per topic — because `inDegree + outDegree` now double-counts *and* 12 rows name one topic through two raw labels ("AI"/"machine learning"); every view that ranks or sizes by connectedness reads it. `renderGraph` now collapses EDGES to one line per unordered pair: without it every relationship draws twice and `forceLink` pulls twice, contracting the deliberately loose layout — 1520 edges → **754** lines, actually *fewer* elements than the 854 before. Verified all 5 views, version-filter interaction, and slot integrity vs HEAD (only the two connection columns changed, no slot shifts); tests 20/20, zero parser warnings, no console errors. Also corrected README's "roughly 30% unresolved" to the true ~15%, which my change had made materially wrong.)*

> Okay, add the first test.
> *(Added **"integration: every connection in the real CSV is mutual"** to `parse.test.mjs` — 21 tests, all green. It folds `payload.edges` into per-topic neighbour **Sets** (so the 12 duplicate-raw-label rows collapse naturally) and asserts each edge has its reverse. Lives in the integration section, not the synthetic-CSV section, because several synthetic fixtures are deliberately one-way; and it names offenders rather than just counting, since the fix is always "append to the target row's two aligned columns". **Verified the failure path, not just the pass**: deliberately deleted one back-link (fails, naming the exact pair), then all 10 (reports 10), then all 34 to a hub (reports "…and 24 more" — the truncation branch). Restored the CSV byte-identically from a backup each time, and reverted a timestamp-only `data.js` regeneration so the commit is just the test. Docs: ARCHITECTURE and README now note that the parser cannot catch a one-way row — it is valid CSV producing a warning-free data.js — so the test is the only guard; LEARNINGS' manual check snippet replaced by a pointer to it.)*

## 2026-12-06

> What are some good topics to add next?
> *(Answered from a read-only gap analysis of `data.js` — **no data or code changed**. Three signals: (1) the 263 unresolved connection slots, ranked by label — the dataset already points at topics it doesn't have: **architecture** (26 slots), **evolution** (18), **economics** (17), **software architecture** (16), **theory of computation** (13), **distributed systems / DDIA** (10), **generative art** (9), **filmmaking** (8), **music theory** (6), **probability** (6), **relativity** (5), **information retrieval** (5) — a dozen fields that would retire ~140 of the 263 faded chips; (2) people who recur with no node of their own — Christopher Alexander (6 topics link to him by name), Shannon, Turing, Ostrom, Fuller — plus conspicuous absences (Einstein appears nowhere; Darwin in no key-figure list; Wittgenstein once); (3) the under-filled v9 groups — *Cross-Cutting Concepts & Lenses* has 2 topics, *Non-Western & Comparative Knowledge Systems* 4, *Seminal Books & Texts* 3. Recommended a **v10 batch of ~30** led by the twelve fields. Side finding, queued as a separate task rather than fixed here: **67 unresolved slots across 42 labels already have a matching topic** ("dsp", "cryptography", "psychoacoustics", "geometry & topology", "borges", …) and only need their `connects_to_ids` slot filled, with the back-link on the target row.)*

> One thing I forgot to add is, this vault contains topics which are not part of the repo - https://github.com/digster/knowledge yet. Consider this while forming your opinion.
> *(Cloned `digster/knowledge` read-only and cross-checked — it overturned most of the first answer. **10 of the 12 fields I led with are already written up there** (Architecture, Evolution, Economics, Theory of Computation, Algorithmic Art, Filmmaking, Music Theory, Probability, Relativity, Information Retrieval), plus Christopher Alexander, Buckminster Fuller and DDIA. The 263 unresolved slots are really **143 pointers into the knowledge repo + 65 already-in-vault + 55 genuine gaps**. Revised shortlist of topics absent from *both*: Software Architecture, Design Theory & Industrial Design, Classical Mechanics & Electromagnetism, Organizational Design, Tacit Knowledge & Expertise, Philosophy of Language, Large Language Models & Transformers, Herbert Simon, plus the lens / non-Western / book picks that survived. Also surfaced: 15 v5 topics are in both places, and the 20 topics pruned in June were treated as a taste signal and not re-proposed. Still **no data or code changed**; recorded the vault↔knowledge relationship in LEARNINGS so the faded chips aren't misread as gaps again.)*

> That helps. Also, I am looking to expand my domains. Also advice for topics that don't necessarily fit in the current links. And then show me the current suggested and the new ones that you would think of, combined at the end.
> *(Still analysis only — **no data or code changed**. Checked ~190 candidate terms against both the vault and the knowledge repo (vault topic mentions, knowledge pages / folders, and knowledge **note titles**, since a title hit means a dedicated write-up already exists). Found nine domains with no topic in either place and proposed 33 new topics across them: **Body & Medicine**, **History & Society**, **Earth & Space**, **Engineering the physical world**, **Money & the Firm**, **Power & Conflict**, **Religion & Contemplative Traditions**, **Learning, Emotion & the Social Mind**, **Arts & Letters** — plus standalone picks that fit no current link (Constructed Languages, Scenario Planning, Negotiation, Intelligence Analysis). Presented them merged with the 18 earlier picks as one 51-topic list grouped by area, with a first pick per domain. Flagged two things: Arts & Letters is the least certain given the June pruning, and new domains need new discipline groupings — an 11th `discipline_phase` flows through the CSV but needs a subtitle in `parse.mjs` and a colour in `index.html`, or the parser warns and the zero-warnings test fails.)*

> Ok, out of the topics from the new domains, only keep the following and then show the final list again - Human Physiology & Homeostasis · The Biology of Aging · The Industrial Revolution & the Great Divergence · Rise & Collapse of Complex Societies · Demography & Population Dynamics · Spaceflight & Orbital Mechanics · Electronics & the Semiconductor · Military Strategy (Sun Tzu, Clausewitz, Boyd) · Propaganda & Persuasion · Intelligence Analysis · Comparative Religion · The Science of Creativity · Social Psychology · Art History · Constructed Languages · Scenario Planning & Futures Studies
> *(Trimmed the 33 new-domain candidates to the user's **16**; the 18 earlier picks stand, so the shortlist is now **34 topics**. Dropped by the user: Medicine & the Logic of Evidence, Historiography, Geology, Oceans, Manufacturing & Toyota, Safety Engineering, Accounting, Finance, Innovation & Diffusion, Negotiation, International Relations, Contemplative Practice, Talmudic Reasoning, Learning Science, Emotion & Affective Science, Poetry & Poetics, Jazz & Improvisation. Noted that the trimmed set fits the existing ten disciplines, so no new discipline grouping is required. Still a shortlist — **nothing added to the CSV**.)*
