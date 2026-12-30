// Reads the inputs of the action.

export const input = (name, env = process.env) => (env[`INPUT_${name.toUpperCase()}`] ?? "").trim();

export const lines = (value) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** `path | alt text`, where the alt text is optional. */
export function mediaOf(value) {
  return lines(value).map((line) => {
    const [source, ...alt] = line.split(" | ");
    return { source: source.trim(), alt: alt.join(" | ").trim() };
  });
}

export const threadOf = (value) =>
  value
    .split(/^\s*---\s*$/m)
    .map((part) => part.trim())
    .filter(Boolean);

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The accounts that the lines name, each one time. Fails with the accounts that the key can use. */
export function choose(wanted, accounts) {
  const found = new Map();
  for (const line of wanted) {
    const [, platform = "", handle = ""] = /^([a-z0-9]+):\s*@?(.+)$/i.exec(line) ?? [];
    const matches = ID.test(line)
      ? accounts.filter(({ id }) => id === line.toLowerCase())
      : accounts.filter((a) => a.platform === platform.toLowerCase() && a.handle?.toLowerCase() === handle.toLowerCase());
    if (matches.length !== 1) {
      const known = accounts.map((a) => `${a.platform}:${a.handle}`).join(", ") || "none";
      const problem = matches.length > 1 ? "more than one workspace has it, so use its ID" : `the key can use: ${known}`;
      throw new Error(`Account \`${line}\`: ${problem}.`);
    }
    found.set(matches[0].id, matches[0]);
  }
  if (found.size === 0) throw new Error("The input `accounts` is empty. Name one account on each line, such as `bluesky:acme.dev`.");
  return [...found.values()];
}
