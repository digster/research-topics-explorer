// theme.test.mjs
// Tests for light/dark theming in index.html.
//
// Run: node --test
//
// index.html has no build step and no module exports, so these tests read it as
// text: they run the <head> theme script in a sandbox with stubbed browser
// globals, and check the two CSS palettes against each other. That covers what
// breaks quietly — a wrong startup theme, a colour that ignores the theme, or
// unreadable text. The click itself needs a real browser.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");

/* --- Startup resolution ---------------------------------------------------- */

const headScript = html.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>/)[1];

// Run the <head> script and return the theme it put on <html>.
function startupTheme({ saved = null, osDark = false, storageBlocked = false }) {
  const root = { dataset: {} };
  vm.runInNewContext(headScript, {
    window: { matchMedia: () => ({ matches: osDark }) },
    document: { documentElement: root },
    localStorage: {
      getItem(key) {
        if (storageBlocked) throw new Error("SecurityError");
        return key === "rte:theme" ? saved : null;
      },
    },
  });
  return root.dataset.theme;
}

test("theme: with no saved choice, startup follows the OS", () => {
  assert.equal(startupTheme({ osDark: false }), "light");
  assert.equal(startupTheme({ osDark: true }), "dark");
});

test("theme: a saved choice beats the OS setting", () => {
  assert.equal(startupTheme({ saved: "light", osDark: true }), "light");
  assert.equal(startupTheme({ saved: "dark", osDark: false }), "dark");
});

test("theme: junk values and blocked storage fall back to the OS", () => {
  assert.equal(startupTheme({ saved: "sepia", osDark: true }), "dark");
  assert.equal(startupTheme({ saved: "", osDark: false }), "light");
  assert.equal(startupTheme({ storageBlocked: true, osDark: true }), "dark");
});

test("theme: the script runs before the stylesheet, so there is no flash", () => {
  assert.ok(html.indexOf(headScript) < html.indexOf("<style>"));
});

/* --- Palettes -------------------------------------------------------------- */

const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, "");
const LIGHT_BLOCK = /:root \{([^}]*)\}/;
const DARK_BLOCK = /:root\[data-theme="dark"\] \{([^}]*)\}/;

function tokens(block) {
  return new Map([...css.match(block)[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}
const light = tokens(LIGHT_BLOCK);
const dark = tokens(DARK_BLOCK);

const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i;

// Colours that are deliberately the same in both themes.
const SHARED = /^--(graph-|accent-v\d+$|marked-accent$)/;

test("theme: every light colour token has a dark counterpart", () => {
  const missing = [...light].filter(([k, v]) => COLOUR.test(v) && !SHARED.test(k) && !dark.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], "add these to the dark block, or to SHARED if they should not change");
});

test("theme: the dark palette only overrides tokens that exist", () => {
  assert.deepEqual([...dark.keys()].filter(k => !light.has(k)), []);
});

test("theme: rules use tokens, not literal colours", () => {
  const rules = css.replace(LIGHT_BLOCK, "").replace(DARK_BLOCK, "");
  const offenders = [...rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => COLOUR.test(body))
    .map(([, selector]) => selector.trim())
    // The graph canvas is dark in both themes; the tick sits on --marked-accent, which is shared.
    .filter(sel => !/^\.(force-graph|graph-overlay)\b/.test(sel) && sel !== ".mark-toggle.on");
  assert.deepEqual(offenders, []);
});

/* --- Contrast (WCAG 2 AA for body text: 4.5:1) ------------------------------ */

const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));   // color-mix(in srgb)
function luminance(c) {
  const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("theme: dark text meets AA on every surface it is used on", () => {
  const pairs = [
    ...["--ink", "--ink-dim", "--ink-faint", "--accent"].flatMap(fg =>
      ["--paper", "--card", "--header-bg", "--rail-bg"].map(bg => [fg, bg])),
    ["--ink", "--card-2"], ["--ink-dim", "--card-2"],      // chips
    ["--ink", "--paper-2"], ["--accent", "--accent-soft"], // rail hover, thinker count
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(rgb(dark.get(fg)), rgb(dark.get(bg)));
    assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
  }
});

test("theme: every discipline tag stays readable in dark mode", () => {
  const palette = html.match(/const DISCIPLINE_COLORS = \{([^}]*)\}/)[1].match(/#[0-9a-f]{6}/gi);
  assert.equal(palette.length, 10);
  const inkShare = parseFloat(dark.get("--disc-ink-mix")) / 100;
  for (const hex of palette) {
    // Mirrors discInk() on discTint() in index.html.
    const ratio = contrast(mix(rgb(hex), rgb(dark.get("--ink")), inkShare), mix(rgb(hex), rgb(dark.get("--card")), 0.15));
    assert.ok(ratio >= 4.5, `tag text for ${hex} is ${ratio.toFixed(2)}:1`);
  }
});
