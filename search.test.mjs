// search.test.mjs
// Tests for the Catalog and Thinkers search in index.html.
//
// Run: node --test
//
// Like the other index.html suites, this reads the page as text because it has
// no exports: it runs the "Catalog search" section in a sandbox. The behaviour
// tests use a small made-up dataset; the last group checks the promises that
// must hold for every topic in the real data.js, however many get added.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const section = html.match(/^const SEARCH_WORD = [\s\S]*?(?=^\/\* =+\n   Global state)/m)[0];
const functionSource = (name) => html.match(new RegExp(`^function ${name}\\([\\s\\S]*?^\\}`, "m"))[0];

// Load the section for a set of topics. `find(query)` returns topic names, best first.
function load(topics) {
  const app = vm.runInNewContext(`
    const STATE = { search: "" };
    ${["escapeHtml", "looksLikePerson", "buildThinkerIndex"].map(functionSource).join("\n")}
    ${section}
    ({ STATE, currentSearch, highlightMatches, matchContext, buildThinkerIndex, buildNameIndex, searchNames });
  `, { TOPICS: topics });
  const nameOf = new Map(topics.map(t => [t.id, t.name]));
  const search = (query) => { app.STATE.search = query; return app.currentSearch(); };
  const find = (query) => [...search(query).scores].sort((a, b) => b[1] - a[1]).map(([id]) => nameOf.get(id));
  return { ...app, search, find };
}

function topic(name, { figures = [], description = "", links = [] } = {}) {
  return {
    id: name, name, keyFigures: figures, description,
    connections: links.map(([raw, targetId]) => ({ raw, targetId })),
  };
}

const LLM = "Large Language Models & Transformers";
const SAMPLE = [
  topic("Process Philosophy", { figures: ["Whitehead"], description: "Escher drew it; a particular art of change." }),
  topic("M.C. Escher", { figures: ["Escher"], description: "Impossible staircases." }),
  topic("Gödel, Escher, Bach: An Eternal Golden Braid", { figures: ["Hofstadter"], description: "Strange loops." }),
  topic("Game Theory & Mechanism Design", { figures: ["von Neumann", "Nash"], description: "Rules and incentives." }),
  topic("Goodhart's Law & the Limits of Metrics", { description: "The Mythical Man-Month warns of it too." }),
  topic("The Mythical Man-Month", { figures: ["Brooks"], description: "Adding people makes a late project later." }),
  topic("Electronics & the Semiconductor", { links: [["AI", LLM], ["GEB (Group B)", "Gödel, Escher, Bach: An Eternal Golden Braid"]] }),
  topic(LLM, { figures: ["Vaswani"], description: "The *attention* mechanism, at scale." }),
  topic("Art History", { figures: ["Gombrich", "Panofsky"], description: "Style and period." }),
];
const app = load(SAMPLE);

/* --- Ranking ---------------------------------------------------------------- */

test("search: a topic ranks above topics that only mention it", () => {
  assert.deepEqual(app.find("escher"), ["M.C. Escher", "Gödel, Escher, Bach: An Eternal Golden Braid", "Process Philosophy"]);
  assert.deepEqual(app.find("The Mythical Man-Month"), ["The Mythical Man-Month", "Goodhart's Law & the Limits of Metrics"]);
});

test("search: a whole-word mention beats a longer word that merely starts the same", () => {
  const { find } = load([topic("Brian Eno", { figures: ["Music for Airports"] }), topic("Pragmatism", { description: "Bridges to AI." })]);
  assert.deepEqual(find("ai"), ["Pragmatism", "Brian Eno"]);
});

/* --- Matching --------------------------------------------------------------- */

test("search: accents, case, punctuation and '&' / 'and' do not matter", () => {
  assert.equal(app.find("godel")[0], "Gödel, Escher, Bach: An Eternal Golden Braid");
  assert.equal(app.find("GO\u0308DEL")[0], "Gödel, Escher, Bach: An Eternal Golden Braid");   // decomposed ö
  assert.equal(app.find("mc escher")[0], "M.C. Escher");
  assert.equal(app.find("goodharts law")[0], "Goodhart's Law & the Limits of Metrics");
  assert.equal(app.find("goodhart’s law")[0], "Goodhart's Law & the Limits of Metrics");       // curly apostrophe
  assert.equal(app.find("game theory and mechanism design")[0], "Game Theory & Mechanism Design");
  assert.equal(app.find("man month")[0], "The Mythical Man-Month");
  assert.equal(app.find("manmonth")[0], "The Mythical Man-Month");
});

test("search: words match in any order, across fields, and all must match", () => {
  assert.deepEqual(app.find("design  game"), ["Game Theory & Mechanism Design"]);
  assert.deepEqual(app.find("nash incentives"), ["Game Theory & Mechanism Design"]);
  assert.deepEqual(app.find("escher staircases"), ["M.C. Escher"]);
});

test("search: matches the start of words, not the middle", () => {
  // "particular" contains "art"; only the whole word in the same description counts.
  assert.deepEqual(app.find("art"), ["Art History", "Process Philosophy"]);
  assert.deepEqual(app.find("semicond"), ["Electronics & the Semiconductor"]);
  assert.deepEqual(app.find("ticular"), []);                                                  // no looser match either
});

test("search: singular and plural find each other", () => {
  assert.deepEqual(app.find("semiconductors"), ["Electronics & the Semiconductor"]);
  assert.equal(app.find("language model")[0], LLM);
});

test("search: finds a topic by its initials and by the labels others link it with", () => {
  assert.deepEqual(app.find("llm"), [LLM]);
  assert.deepEqual(app.find("ai"), [LLM]);
  assert.deepEqual(app.find("geb"), ["Gödel, Escher, Bach: An Eternal Golden Braid"]);
  // The "(Group B)" suffix is a pointer into the source notes, not part of the label.
  assert.equal(app.search("group").scores.size, 0);
});

test("search: typos are forgiven, but only when nothing matches exactly", () => {
  assert.deepEqual(app.find("eschre"), ["M.C. Escher", "Gödel, Escher, Bach: An Eternal Golden Braid"]);
  assert.equal(app.search("eschre").loose, true);
  assert.deepEqual(app.find("semicnductor"), ["Electronics & the Semiconductor"]);
  assert.equal(app.search("escher").loose, false);
  assert.equal(app.search("zzzz").scores.size, 0);
  assert.equal(app.search("xyz").scores.size, 0);                                             // too short to guess
});

test("search: a short typo must resemble the whole word, not just its beginning", () => {
  // One edit turns "marx" into "mar", which begins all of these; only "Mars" is really close.
  const { find } = load(["Prediction Markets", "Marshall McLuhan", "Marvin Minsky", "Mars"].map(name => topic(name)));
  assert.deepEqual(find("marx"), ["Mars"]);
  // Longer words are distinctive enough to forgive a typo while still typing.
  assert.deepEqual(find("marhsa"), ["Marshall McLuhan"]);
});

test("search: a blank or punctuation-only box is no search at all", () => {
  for (const query of ["", "   ", "&", "?!"]) assert.equal(app.search(query), null);
  assert.ok(app.search("the").scores.size > 0, "filler words still work on their own");
});

/* --- What the card shows ---------------------------------------------------- */

test("search: highlighting marks whole matched words and escapes HTML", () => {
  assert.equal(app.highlightMatches("Gödel, <b>Bach</b>", app.search("godel")), "<mark>Gödel</mark>, &lt;b&gt;Bach&lt;/b&gt;");
  assert.equal(app.highlightMatches("A & B", null), "A &amp; B");
});

test("search: a card explains a match it would not otherwise show", () => {
  const byName = new Map(SAMPLE.map(t => [t.name, t]));
  const context = (name, query) => app.matchContext(byName.get(name), name, app.search(query));
  assert.equal(context("M.C. Escher", "escher"), "", "already visible in the title");
  assert.equal(context(LLM, "ai"), "linked as “<mark>AI</mark>”");
  assert.equal(context(LLM, "attention"), "The <mark>attention</mark> mechanism, at scale.");
});

test("search: a long description is cut around the match, on word boundaries", () => {
  const snippet = (description) => {
    const haystack = topic("Haystack", { description });
    const { matchContext, search } = load([haystack]);
    return matchContext(haystack, haystack.name, search("needle"));
  };
  const text = snippet(`${"before ".repeat(30)}needle ${"after ".repeat(30)}`);
  assert.match(text, /^…(before )+<mark>needle<\/mark>( after)+…$/);
  assert.ok(text.length < 170, `snippet too long: ${text.length}`);
  // With no space to cut at, the match itself must still be shown.
  assert.match(snippet(`${"x/".repeat(40)}needle ${"after ".repeat(30)}`), /^…<mark>needle<\/mark>/);
});

/* --- Thinkers --------------------------------------------------------------- */

// `find(query)` returns the names that match, whole-name matches before partial ones.
function loadNames(names) {
  const index = app.buildNameIndex(names);
  const search = (query) => app.searchNames(index, query);
  const find = (query) => [...search(query).scores].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  return { search, find };
}
const people = loadNames([
  "Kantorovich", "Kant", "Kurt Gödel", "Lévi-Strauss", "H.L.A. Hart", "von Neumann", "Nietzsche", "Amartya Sen", "Marr",
]);

test("thinkers: names are found without accents, punctuation or the right word order", () => {
  for (const query of ["godel", "Gödel", "KURT GODEL", "godel kurt"]) assert.deepEqual(people.find(query), ["Kurt Gödel"], query);
  for (const query of ["levi-strauss", "levi strauss", "levistrauss"]) assert.deepEqual(people.find(query), ["Lévi-Strauss"], query);
  assert.deepEqual(people.find("hla hart"), ["H.L.A. Hart"]);
  assert.deepEqual(people.find("neumann"), ["von Neumann"]);
});

test("thinkers: every typed word must match, from the start of a word", () => {
  assert.deepEqual(people.find("mar"), ["Marr"], "not the middle of 'Amartya'");
  assert.deepEqual(people.find("kurt kant"), []);
});

test("thinkers: a name typed in full comes before longer names that start with it", () => {
  assert.deepEqual(people.find("kant"), ["Kant", "Kantorovich"]);
});

test("thinkers: typos are forgiven, but only when nothing matches exactly", () => {
  assert.deepEqual(people.find("nietzche"), ["Nietzsche"]);
  assert.equal(people.search("nietzche").loose, true);
  assert.equal(people.search("kant").loose, false);
  assert.deepEqual(people.find("zzzz"), []);
});

test("thinkers: a blank or punctuation-only box is no search at all", () => {
  for (const query of ["", "  ", "."]) assert.equal(people.search(query), null);
});

/* --- Promises over the real dataset ----------------------------------------- */

const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL("./data.js", import.meta.url), "utf8"), sandbox);
const topics = Array.from(sandbox.window.RESEARCH_DATA.topics);   // a host array, so deepEqual can compare
const real = load(topics);
const titles = topics.map(t => t.name);

// The way people type: no accents, no punctuation, no capitals.
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/&/g, "and")
  .replace(/[.'’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();

// Titles that do not come first when searched for in the form `typed(title)`.
const notFirst = (typed) => titles
  .filter(title => real.find(typed(title))[0] !== title)
  .map(title => `"${typed(title)}" -> ${real.find(typed(title))[0]}`);

test("search: every topic comes first when its exact title is typed", () => {
  assert.deepEqual(notFirst(title => title), []);
});

test("search: every topic comes first when its title is typed plainly", () => {
  assert.deepEqual(notFirst(plain), []);
});

test("thinkers: everyone can be found by typing their name plainly", () => {
  const names = Array.from(real.buildThinkerIndex(topics).keys());
  const { search } = loadNames(names);
  const missing = names.filter(name => {
    const found = search(plain(name));
    return found.loose || !found.scores.has(name);
  });
  assert.ok(names.length > 0);
  assert.deepEqual(missing, []);
});
