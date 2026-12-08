const assert = require("node:assert/strict");
const test = require("node:test");
const { findGameCover } = require("../services/gameArtwork");

function mockRawgResponse(results) {
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ results })
  });
}

test("uses an exact RAWG match when SteamGridDB has no cover", async (t) => {
  const originalFetch = global.fetch;
  const originalRawgKey = process.env.RAWG_API_KEY;
  const originalSteamGridDbKey = process.env.STEAMGRIDDB_API_KEY;
  t.after(() => {
    global.fetch = originalFetch;
    if (originalRawgKey === undefined) delete process.env.RAWG_API_KEY;
    else process.env.RAWG_API_KEY = originalRawgKey;
    if (originalSteamGridDbKey === undefined) delete process.env.STEAMGRIDDB_API_KEY;
    else process.env.STEAMGRIDDB_API_KEY = originalSteamGridDbKey;
  });

  delete process.env.STEAMGRIDDB_API_KEY;
  process.env.RAWG_API_KEY = "test-key";
  mockRawgResponse([{
    name: "The Witcher 3: Wild Hunt",
    background_image: "https://example.test/witcher.jpg"
  }]);

  assert.equal(await findGameCover("The Witcher 3: Wild Hunt"), "https://example.test/witcher.jpg");
});

test("does not use a non-exact RAWG title as cover art", async (t) => {
  const originalFetch = global.fetch;
  const originalRawgKey = process.env.RAWG_API_KEY;
  const originalSteamGridDbKey = process.env.STEAMGRIDDB_API_KEY;
  t.after(() => {
    global.fetch = originalFetch;
    if (originalRawgKey === undefined) delete process.env.RAWG_API_KEY;
    else process.env.RAWG_API_KEY = originalRawgKey;
    if (originalSteamGridDbKey === undefined) delete process.env.STEAMGRIDDB_API_KEY;
    else process.env.STEAMGRIDDB_API_KEY = originalSteamGridDbKey;
  });

  delete process.env.STEAMGRIDDB_API_KEY;
  process.env.RAWG_API_KEY = "test-key";
  mockRawgResponse([{
    name: "Elden Ring Nightreign",
    background_image: "https://example.test/nightreign.jpg"
  }]);

  assert.equal(await findGameCover("Elden Ring"), "");
});

test("matches trademark and edition suffixes to the base game artwork", async (t) => {
  const originalFetch = global.fetch;
  const originalRawgKey = process.env.RAWG_API_KEY;
  const originalSteamGridDbKey = process.env.STEAMGRIDDB_API_KEY;
  t.after(() => {
    global.fetch = originalFetch;
    if (originalRawgKey === undefined) delete process.env.RAWG_API_KEY;
    else process.env.RAWG_API_KEY = originalRawgKey;
    if (originalSteamGridDbKey === undefined) delete process.env.STEAMGRIDDB_API_KEY;
    else process.env.STEAMGRIDDB_API_KEY = originalSteamGridDbKey;
  });

  delete process.env.STEAMGRIDDB_API_KEY;
  process.env.RAWG_API_KEY = "test-key";
  const matches = new Map([
    ["HELLDIVERS™ 2", "HELLDIVERS 2"],
    ["Hunt: Showdown 1896 (Test Server)", "Hunt: Showdown"],
    ["Dying Light 2 Stay Human: Reloaded Edition", "Dying Light 2 Stay Human"],
    ["Divinity: Original Sin (Classic)", "Divinity: Original Sin"],
    ["ARMORED CORE™ VI FIRES OF RUBICON™", "Armored Core VI: Fires of Rubicon"]
  ]);
  global.fetch = async (url) => {
    const query = new URL(url).searchParams.get("search");
    const name = matches.get(query);
    return {
      ok: true,
      json: async () => ({
        results: [{ name, background_image: "https://example.test/cover.jpg" }]
      })
    };
  };

  for (const title of matches.keys()) {
    assert.equal(await findGameCover(title), "https://example.test/cover.jpg", title);
  }
});
