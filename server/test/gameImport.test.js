const assert = require("node:assert/strict");
const test = require("node:test");
const { parseGameCsv } = require("../services/gameImport");

test("imports a Steam library CSV with a UTF-8 BOM", () => {
  const csv = "\uFEFFgame,id,hours,last_played,metascore,release_date\r\n"
    + '"Elden Ring",1245620,82.5,2025-11-01,94,2022-02-24\r\n'
    + '"7 Days to Die",251570,,,,2024-07-25\r\n';

  assert.deepEqual(parseGameCsv(csv), [
    { title: "Elden Ring", hoursPlayed: "82.5", releaseYear: "2022", platform: "PC" },
    { title: "7 Days to Die", hoursPlayed: "", releaseYear: "2024", platform: "PC" }
  ]);
});

test("keeps the catalog CSV fields and quoted commas intact", () => {
  const csv = 'title,platform,releaseYear,hoursPlayed,notes\r\n'
    + '"Doom, Eternal",PC,2020,15,"Great, fast game"\r\n';

  assert.deepEqual(parseGameCsv(csv), [
    { title: "Doom, Eternal", platform: "PC", releaseYear: "2020", hoursPlayed: "15", notes: "Great, fast game" }
  ]);
});
