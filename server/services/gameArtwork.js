// Looks up portrait game artwork with SteamGridDB.
// The API key stays on the backend, never in the React client.
const STEAMGRIDDB_BASE = "https://www.steamgriddb.com/api/v2";

function normalizeTitle(title) {
  return String(title || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function requestSteamGridDB(endpoint, apiKey, signal) {
  const response = await fetch(`${STEAMGRIDDB_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal
  });
  if (!response.ok) {
    throw new Error(`SteamGridDB returned HTTP ${response.status}`);
  }
  return response.json();
}

async function findGameCover(title) {
  const key = process.env.STEAMGRIDDB_API_KEY;
  if (!key || typeof title !== "string" || !title.trim()) return "";

  try {
    // One time limit for both requests, so saving a game cannot hang indefinitely.
    const signal = AbortSignal.timeout(12000);
    const searchResult = await requestSteamGridDB(
      `/search/autocomplete/${encodeURIComponent(title.trim())}`,
      key,
      signal
    );

    const candidates = Array.isArray(searchResult.data) ? searchResult.data : [];
    const wantedName = normalizeTitle(title);
    // Prefer an exact game-title match over another game in the same series.
    const matchedGame = candidates.find(
      (candidate) => normalizeTitle(candidate.name) === wantedName
    );
    if (!matchedGame || !Number.isInteger(matchedGame.id)) return "";

    const gridResult = await requestSteamGridDB(
      `/grids/game/${matchedGame.id}?dimensions=600x900,342x482`,
      key,
      signal
    );
    const grids = Array.isArray(gridResult.data) ? gridResult.data : [];
    const cover = grids.find((grid) =>
      typeof grid.url === "string" && grid.url.startsWith("https://")
    );
    return cover?.url || "";
  } catch (error) {
    // The app must still save the game if the artwork provider is unavailable.
    console.warn(`Artwork lookup failed for "${title}": ${error.message}`);
    return "";
  }
}

module.exports = { findGameCover };
