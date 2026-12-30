// Puts files in the media library of a workspace.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, extname, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
};
const DEADLINE_MS = 180_000;

/** The ID of a file in the library of the workspace, when an action can use it. */
export async function library(api, workspaceId, { source, alt }, folder = process.env.GITHUB_WORKSPACE ?? process.cwd()) {
  const workspace = `/v1/workspaces/${workspaceId}`;
  const deadline = Date.now() + DEADLINE_MS;
  const id = /^https:\/\//i.test(source)
    ? await imported(api, workspace, source, alt, deadline)
    : await uploaded(api, workspace, source, alt, folder);
  for (;;) {
    const asset = await api.get(`${workspace}/media/${id}`);
    if (asset.status === "ready") return id;
    if (asset.status === "failed" || Date.now() > deadline) {
      throw new Error(`Media \`${source}\`: ${asset.failure_code ?? "it was not ready in time"}.`);
    }
    await sleep(1000);
  }
}

async function imported(api, workspace, url, alt, deadline) {
  let job = await api.post(`${workspace}/media-imports`, { source_url: url, ...(alt && { alt_text: alt }) });
  while (job.status !== "succeeded") {
    if (["failed", "canceled"].includes(job.status) || Date.now() > deadline) {
      throw new Error(`Media \`${url}\`: ${job.failure_code ?? job.status}.`);
    }
    await sleep(1000);
    job = await api.get(`${workspace}/media-imports/${job.id}`);
  }
  return job.media_asset_id;
}

async function uploaded(api, workspace, path, alt, folder) {
  const type = TYPES[extname(path).toLowerCase()];
  if (!type) throw new Error(`Media \`${path}\`: use ${Object.keys(TYPES).join(", ")} or an https URL.`);
  const full = resolve(folder, path);
  if (!full.startsWith(resolve(folder) + sep)) throw new Error(`Media \`${path}\`: the file must be in the workspace.`);
  const bytes = await readFile(full).catch(() => {
    throw new Error(`Media \`${path}\`: there is no such file. Did the workflow check the repository out?`);
  });
  const intent = await api.post(`${workspace}/media`, {
    filename: basename(path),
    mime_type: type,
    bytes: bytes.length,
    checksum_sha256: createHash("sha256").update(bytes).digest("hex"),
    ...(alt && { alt_text: alt }),
  });
  if (intent.outcome === "already_present") {
    if (intent.duplicate?.restore_url) await api.post(intent.duplicate.restore_url);
    return intent.asset.id;
  }
  const stored = await fetch(intent.upload_url, { method: "PUT", headers: intent.required_headers, body: bytes });
  if (!stored.ok) throw new Error(`Media \`${path}\`: the storage answered with the status ${stored.status}.`);
  await api.post(intent.finalize_url);
  return intent.asset.id;
}
