function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

const fieldNames = {
  title: "title",
  game: "title",
  name: "title",
  platform: "platform",
  genre: "genre",
  releaseyear: "releaseYear",
  release_year: "releaseYear",
  release_date: "releaseYear",
  status: "status",
  hoursplayed: "hoursPlayed",
  hours: "hoursPlayed",
  rating: "rating",
  priority: "priority",
  progress: "progress",
  datestarted: "dateStarted",
  datecompleted: "dateCompleted",
  notes: "notes",
  coverurl: "coverUrl"
};

function parseGameCsv(text) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => header.trim().replace(/^\uFEFF/, "").toLowerCase());
  const isSteamLibrary = ["game", "id", "hours", "last_played", "release_date"]
    .every((header) => headers.includes(header));

  return rows.slice(1).map((row) => {
    const entry = {};
    headers.forEach((header, index) => {
      const field = fieldNames[header];
      if (field) entry[field] = row[index] || "";
    });

    if (entry.releaseYear) {
      entry.releaseYear = entry.releaseYear.match(/\b(?:19|20|21)\d{2}\b/)?.[0] || "";
    }
    if (!entry.platform && isSteamLibrary) entry.platform = "PC";
    return entry;
  });
}

module.exports = { parseGameCsv };
