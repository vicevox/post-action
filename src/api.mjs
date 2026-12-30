// The ViceVox REST API: https://vicevox.com/docs

/** A refusal in the words of the API. It never has the key. */
export class ViceVoxError extends Error {}

export function client(apiKey, base = "https://api.vicevox.com") {
  const key = apiKey.trim();
  if (!key) throw new ViceVoxError("The input `api-key` is empty. Is the secret set for this repository and this event?");

  async function call(method, path, body, headers = {}) {
    let response;
    try {
      response = await fetch(base + path, {
        method,
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...headers },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
    } catch (error) {
      throw new ViceVoxError(`ViceVox did not answer (${error.name}).`);
    }
    const text = await response.text();
    let answer = null;
    try {
      answer = JSON.parse(text);
    } catch {
      // A body that is not JSON has nothing to show.
    }
    if (response.ok) return answer;
    const detail = answer?.detail ?? answer?.title;
    throw new ViceVoxError(detail ? `${detail} (${answer.code ?? response.status})` : `ViceVox answered with the status ${response.status}.`);
  }

  return {
    get: (path) => call("GET", path),
    post: (path, body, headers) => call("POST", path, body, headers),
  };
}
