// Posts from each account and waits until the posts are live.

import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import { library } from "./media.mjs";

const WAIT_SECONDS = 45;
const OPEN = ["queued", "running"];

/** What failed or waits for a person, in one sentence. Empty for a post that is live or planned. */
function problemOf({ status, error, challenge }) {
  if (status === "succeeded" || status === "scheduled") return "";
  if (status === "needs_approval") return "The post waits for a person to approve it in ViceVox.";
  if (status === "needs_input") return `The platform asks for a step of the owner: ${challenge?.message ?? "open the account in ViceVox"}`;
  if (OPEN.includes(status)) return "The post was not live in time. It goes on in ViceVox.";
  return error ? `${error.message} (${error.code})` : `The post ended as ${status}.`;
}

/**
 * One result for each account. An account that fails does not stop the others.
 *
 * `run` names the step of the workflow run: a run that is started again gives the first post back and
 * does not post twice.
 */
export async function postAll({ api, accounts, body, media, run, dryRun, timeoutSeconds }) {
  const deadline = Date.now() + timeoutSeconds * 1000;
  const files = new Map();
  const mediaIds = async (workspaceId) => {
    if (!files.has(workspaceId)) files.set(workspaceId, Promise.all(media.map((file) => library(api, workspaceId, file))));
    const ids = await files.get(workspaceId);
    return ids.map((id, i) => (media[i].alt ? { id, alt: media[i].alt } : id));
  };

  async function post(account) {
    const about = { account: account.handle, platform: account.platform, id: account.id };
    try {
      const full = { type: "post", ...body, ...(media.length > 0 && { media: await mediaIds(account.workspace_id) }) };
      const path = `/v1/accounts/${account.id}/actions`;
      if (dryRun) {
        await api.post(path, { ...full, validate: true });
        return { ...about, status: "valid", url: null, error: null };
      }
      const key = createHash("sha256").update(JSON.stringify([run, account.id, body, media])).digest("hex");
      const wait = body.run_at ? {} : { wait: WAIT_SECONDS };
      let action = await api.post(path, { ...full, ...wait }, { "idempotency-key": `action-${key}` });
      while (OPEN.includes(action.status) && Date.now() < deadline) {
        await sleep(1000);
        action = await api.get(`/v1/actions/${action.id}?wait=${WAIT_SECONDS}`);
      }
      return { ...about, status: action.status, url: action.result?.url ?? null, error: problemOf(action) || null };
    } catch (error) {
      return { ...about, status: "failed", url: null, error: error.message };
    }
  }
  return await Promise.all(accounts.map(post));
}
