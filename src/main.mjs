import { appendFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

import { client } from "./api.mjs";
import { choose, input, lines, mediaOf, threadOf } from "./inputs.mjs";
import { postAll } from "./post.mjs";

const { GITHUB_ACTION, GITHUB_JOB, GITHUB_OUTPUT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_STEP_SUMMARY } = process.env;

/** A workflow command ends at a line break, so the text must not have one. */
const command = (name, text) => console.log(`::${name}::${text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`);

async function output(name, value) {
  const end = `end-${randomUUID()}`;
  if (GITHUB_OUTPUT) await appendFile(GITHUB_OUTPUT, `${name}<<${end}\n${value}\n${end}\n`);
}

const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");

async function main() {
  const apiKey = input("api-key");
  if (apiKey) command("add-mask", apiKey);
  const api = client(apiKey, process.env.VICEVOX_API);
  const spaces = await api.get("/v1/agency/workspaces");
  const lists = await Promise.all(spaces.map(({ id }) => api.get(`/v1/workspaces/${id}/accounts`)));
  const accounts = choose(lines(input("accounts")), lists.flatMap((list) => list.accounts));

  const thread = threadOf(input("thread"));
  const given = { text: input("text"), title: input("title"), link: input("link"), destination: input("destination"), run_at: input("run-at") };
  const body = { ...Object.fromEntries(Object.entries(given).filter(([, value]) => value)), ...(thread.length > 0 && { thread }) };
  const results = await postAll({
    api,
    accounts,
    body,
    media: mediaOf(input("media")),
    run: [GITHUB_REPOSITORY, GITHUB_RUN_ID ?? randomUUID(), GITHUB_JOB, GITHUB_ACTION],
    dryRun: input("dry-run") === "true",
    timeoutSeconds: Number(input("timeout")) || 300,
  });

  for (const { platform, account, status, url, error } of results) {
    const name = `${platform}:${account}`;
    if (error) command("error", `${name}: ${error}`);
    else console.log(`${name}: ${status}${url ? ` ${url}` : ""}`);
  }
  await output("urls", results.flatMap(({ url }) => url ?? []).join("\n"));
  await output("results", JSON.stringify(results));
  if (GITHUB_STEP_SUMMARY) {
    const rows = results.map((r) => `| ${cell(r.platform)} | ${cell(r.account)} | ${cell(r.status)} | ${cell(r.url ?? r.error)} |`);
    await appendFile(GITHUB_STEP_SUMMARY, `| Platform | Account | Status | Post |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n`);
  }
  if (results.some(({ error }) => error)) process.exitCode = 1;
}

main().catch((error) => {
  command("error", error.message);
  process.exitCode = 1;
});
