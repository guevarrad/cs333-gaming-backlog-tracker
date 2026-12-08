// Looks up game artwork with SteamGridDB, falling back to an exact RAWG match.
// The API key stays on the backend, never in the React client.
const { searchGameMetadata } = require("./gameMetadata");
const STEAMGRIDDB_BASE = "https://www.steamgriddb.com/api/v2";

function normalizeTitle(title) {
  return String(title || "")
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*\((?:classic|test server)\)\s*$/i, "")
    .replace(/\s+(?:reloaded edition|test server|1896)$/i, "")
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

async function findSteamGridDBCover(title) {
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
    console.warn(`Artwork lookup failed for "${title}": ${error.message}`);
    return "";
  }
}

async function findGameCover(title) {
  if (typeof title !== "string" || !title.trim()) return "";

  const steamGridDbCover = await findSteamGridDBCover(title);
  if (steamGridDbCover) return steamGridDbCover;

  const wantedTitle = normalizeTitle(title);
  const candidates = await searchGameMetadata(title);
  return candidates.find((candidate) =>
    normalizeTitle(candidate.title) === wantedTitle && candidate.coverUrl
  )?.coverUrl || "";
}

module.exports = { findGameCover };
