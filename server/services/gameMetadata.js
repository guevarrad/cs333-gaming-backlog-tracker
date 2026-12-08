const RAWG_BASE = "https://api.rawg.io/api";

async function searchGameMetadata(query) {
  const key = process.env.RAWG_API_KEY;
  if (!key || !String(query || "").trim()) return [];

  try {
    const url = new URL(`${RAWG_BASE}/games`);
    url.searchParams.set("key", key);
    url.searchParams.set("search", query.trim());
    url.searchParams.set("page_size", "8");
    const signal = AbortSignal.timeout(12000);
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`RAWG returned HTTP ${response.status}`);
    const payload = await response.json();
    return (payload.results || []).map((game) => ({
      title: game.name,
      releaseYear: game.released ? Number(String(game.released).slice(0, 4)) : null,
      genre: (game.genres || []).map((genre) => genre.name).join(", "),
      platform: (game.platforms || []).map((item) => item.platform?.name).filter(Boolean).join(", "),
      coverUrl: game.background_image || ""
    }));
  } catch (error) {
    console.warn(`Game metadata lookup failed for "${query}": ${error.message}`);
    return [];
  }
}

module.exports = { searchGameMetadata };
