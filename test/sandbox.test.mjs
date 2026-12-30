// Runs the action against the ViceVox Sandbox. VICEVOX_API_KEY is a key of a workspace that has a
// sandbox account, and VICEVOX_HANDLE is the handle of that account.

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const main = fileURLToPath(new URL("../src/main.mjs", import.meta.url));
const { VICEVOX_API_KEY: apiKey, VICEVOX_HANDLE: handle = "demo", PATH, VICEVOX_API } = process.env;
const account = `sandbox:${handle}`;
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
let folder;
before(async () => {
  folder = await mkdtemp(join(tmpdir(), "post-action-"));
  await writeFile(join(folder, "pixel.png"), pixel);
});
after(() => rm(folder, { recursive: true, force: true }));

/** Runs the action as a runner does, and reads its outputs. */
async function act(inputs, runId = randomUUID()) {
  const files = { GITHUB_OUTPUT: join(folder, `out-${randomUUID()}`), GITHUB_STEP_SUMMARY: join(folder, `sum-${randomUUID()}`) };
  const env = { PATH, ...(VICEVOX_API && { VICEVOX_API }), ...files, GITHUB_WORKSPACE: folder, GITHUB_RUN_ID: runId, GITHUB_JOB: "j", GITHUB_ACTION: "a", GITHUB_REPOSITORY: "o/r" };
  for (const [name, value] of Object.entries({ "api-key": apiKey, accounts: account, ...inputs })) env[`INPUT_${name.toUpperCase()}`] = value;
  const { code, stdout } = await new Promise((resolve) => {
    execFile(process.execPath, [main], { env }, (error, stdout) => resolve({ code: error?.code ?? 0, stdout }));
  });
  const outputs = {};
  const written = await readFile(files.GITHUB_OUTPUT, "utf8").catch(() => "");
  for (const [, name, end, value] of written.matchAll(/^(\w+)<<(end-\S+)\n([\s\S]*?)\n\2$/gm)) outputs[name] = value;
  const summary = await readFile(files.GITHUB_STEP_SUMMARY, "utf8").catch(() => "");
  return { code, log: stdout.replace(`::add-mask::${apiKey}`, ""), outputs, summary };
}

test("a run that starts again does not post twice", { concurrency: true }, async () => {
  const runId = randomUUID();
  const inputs = { text: `Release ${runId}`, thread: "Second\n---\nThird" };
  const first = await act(inputs, runId);
  assert.equal(first.code, 0, first.log);
  assert.match(first.outputs.urls, /^https:\/\/vicevox\.com\/sandbox\//);
  assert.equal(JSON.parse(first.outputs.results)[0].status, "succeeded");
  assert.match(first.summary, /\| sandbox \|/);
  assert.equal((await act(inputs, runId)).outputs.urls, first.outputs.urls);
  assert.ok(!first.log.includes(apiKey));
});

test("a post has files and URLs", { concurrency: true }, async () => {
  const media = "pixel.png | One pixel\nhttps://vicevox.com/icons/icon-512.png";
  const { code, log } = await act({ text: `Media ${randomUUID()}`, media });
  assert.equal(code, 0, log);
  const missing = await act({ text: "x", media: "none.png" });
  assert.equal(missing.code, 1);
  assert.match(missing.log, /no such file/);
  assert.match((await act({ text: "x", media: "../x.png" })).log, /must be in the workspace/);
});

test("a dry run checks the post and publishes nothing", { concurrency: true }, async () => {
  const good = await act({ text: "Checked", "dry-run": "true" });
  assert.equal(good.code, 0, good.log);
  assert.equal(good.outputs.urls, "");
  assert.equal(JSON.parse(good.outputs.results)[0].status, "valid");
  const empty = await act({ text: "", "dry-run": "true" });
  assert.equal(empty.code, 1);
  assert.match(empty.log, /::error::sandbox:.* needs `text`/);
});

test("a wrong key or account fails with what to do", { concurrency: true }, async () => {
  assert.match((await act({ text: "x", "api-key": "" })).log, /Is the secret set/);
  assert.match((await act({ text: "x", "api-key": "btk1_wrong" })).log, /::error::/);
  assert.match((await act({ text: "x", accounts: "x:nobody" })).log, /the key can use: .*sandbox:/);
});
