// storage.test.mjs
// index.html must keep working when the browser blocks localStorage.
//
// Run: node --test
//
// With site data blocked, merely touching `localStorage` throws a SecurityError.
// One unguarded read while a view is being built aborts the rest of that view:
// the Catalog once rendered zero cards because restoring a saved sidebar width
// threw. Persistence is optional; rendering is not.
//
// Like theme.test.mjs, this reads index.html as text because it has no exports.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const resizerSource = html.match(/^function makeRailResizer\([\s\S]*?^\}/m)[0];

// Run makeRailResizer against stub elements. `storage` is a getItem stand-in;
// omit it to block storage the way browsers do, by throwing on property access.
function wireResizer(storage) {
  const widths = {}, events = [];
  const sandbox = {
    handle: { addEventListener: (type) => events.push(type) },
    container: { style: { setProperty: (name, value) => { widths[name] = value; } } },
    rail: {},
    storage,
  };
  // The getter is defined inside the context: vm swallows one that throws on the sandbox object.
  vm.runInNewContext(`
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        if (!storage) throw new Error("SecurityError: access is denied");
        return { getItem: storage };
      },
    });
    ${resizerSource}
    makeRailResizer(handle, container, rail, "--w", "key");
  `, sandbox);
  return { widths, events };
}

test("storage: blocked storage leaves the sidebar at its default width, still draggable", () => {
  const { widths, events } = wireResizer();
  assert.deepEqual(widths, {});
  assert.ok(events.includes("pointerdown"), "drag handlers must still be attached");
});

test("storage: a saved sidebar width is restored; missing or junk values are ignored", () => {
  assert.deepEqual(wireResizer(() => "300").widths, { "--w": "300px" });
  assert.deepEqual(wireResizer(() => null).widths, {});
  assert.deepEqual(wireResizer(() => "wide").widths, {});
});

test("storage: every localStorage access in index.html is inside a try block", () => {
  // Blank out brace-free try bodies (keeping newlines so line numbers hold); any access left is unguarded.
  const unguarded = html
    .replace(/\btry\s*\{[^{}]*\}/g, body => body.replace(/[^\n]/g, " "))
    .split("\n")
    .flatMap((line, i) => (/\blocalStorage\.\w/.test(line) ? [`index.html:${i + 1}: ${line.trim()}`] : []));
  assert.deepEqual(unguarded, []);
});
