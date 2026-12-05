// Every message must exist in both languages with the same placeholders, so no screen falls back to a raw key.
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const load = (locale) => JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"));

function flatten(obj, prefix = "", out = new Map()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out.set(key, String(v));
  }
  return out;
}

/** Top-level ICU arguments of a message: "{count, plural, ...}" -> count, "{name}" -> name; rich tags as <tag>. */
function argumentsOf(message) {
  const args = new Set();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    const ch = message[i];
    if (ch === "{") {
      if (depth === 0) {
        const name = /^\{\s*([A-Za-z0-9_]+)/.exec(message.slice(i));
        if (name) args.add(name[1]);
      }
      depth++;
    } else if (ch === "}") depth--;
  }
  for (const m of message.matchAll(/<([a-z]+)>/g)) args.add(`<${m[1]}>`);
  return [...args].sort();
}

const pt = flatten(load("pt"));
const en = flatten(load("en"));

test("pt and en have the same message keys", () => {
  const missingInEn = [...pt.keys()].filter((k) => !en.has(k));
  const missingInPt = [...en.keys()].filter((k) => !pt.has(k));
  assert.deepEqual({ missingInEn, missingInPt }, { missingInEn: [], missingInPt: [] });
});

test("translations use the same placeholders", () => {
  const mismatched = [...pt.keys()]
    .filter((k) => en.has(k))
    .filter((k) => argumentsOf(pt.get(k)).join() !== argumentsOf(en.get(k)).join())
    .map((k) => `${k}: pt=${argumentsOf(pt.get(k))} en=${argumentsOf(en.get(k))}`);
  assert.deepEqual(mismatched, []);
});

test("no message is empty", () => {
  const empty = [...pt, ...en].filter(([, v]) => v.trim() === "").map(([k]) => k);
  assert.deepEqual(empty, []);
});
