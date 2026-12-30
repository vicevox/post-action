import assert from "node:assert/strict";
import { test } from "node:test";

import { choose, input, lines, mediaOf, threadOf } from "../src/inputs.mjs";

const ID = "0199a1b2-1111-7000-8000-000000000001";
const accounts = [
  { id: ID, platform: "x", handle: "Acme" },
  { id: "0199a1b2-1111-7000-8000-000000000002", platform: "bluesky", handle: "acme.dev" },
  { id: "0199a1b2-1111-7000-8000-000000000003", platform: "bluesky", handle: "twice" },
  { id: "0199a1b2-1111-7000-8000-000000000004", platform: "bluesky", handle: "twice" },
];

test("an input is trimmed, and a missing one is empty", () => {
  assert.equal(input("api-key", { "INPUT_API-KEY": " k \n" }), "k");
  assert.equal(input("text", {}), "");
  assert.deepEqual(lines(" a \n\n b"), ["a", "b"]);
});

test("a media line can have an alt text", () => {
  assert.deepEqual(mediaOf("a.png | A chart | 2027\nhttps://example.com/b.png"), [
    { source: "a.png", alt: "A chart | 2027" },
    { source: "https://example.com/b.png", alt: "" },
  ]);
});

test("a line of dashes splits a thread", () => {
  assert.deepEqual(threadOf("two\nlines\n---\nthree -- 3\n---\n"), ["two\nlines", "three -- 3"]);
  assert.deepEqual(threadOf(""), []);
});

test("accounts are found by platform and handle or by ID, each one time", () => {
  assert.deepEqual(choose(["x:@acme", "bluesky: ACME.dev", ID], accounts).map(({ platform }) => platform), ["x", "bluesky"]);
});

test("an account that is not there names the ones that are", () => {
  assert.throws(() => choose(["linkedin:acme"], accounts), /`linkedin:acme`: the key can use: x:Acme, bluesky:acme\.dev/);
  assert.throws(() => choose(["acme"], accounts), /the key can use/);
  assert.throws(() => choose(["bluesky:twice"], accounts), /use its ID/);
  assert.throws(() => choose([], accounts), /`accounts` is empty/);
});
