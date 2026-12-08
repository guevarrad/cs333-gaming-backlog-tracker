require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const Game = require("./models/Game");
const User = require("./models/User");
const { findGameCover } = require("./services/gameArtwork");
const { searchGameMetadata } = require("./services/gameMetadata");
const { parseGameCsv } = require("./services/gameImport");
const { creditGameExperience, initializeGameExperience } = require("./services/gameExperience");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === "production"
  ? ""
  : "development-only-gaming-catalog-secret");

app.use(express.json({ limit: "5mb" }));
app.use(cookieParser());

if (!JWT_SECRET) {
  console.error("JWT_SECRET is required in production.");
}
if (!process.env.STEAMGRIDDB_API_KEY) {
  console.warn("STEAMGRIDDB_API_KEY is missing. Games will save without SteamGridDB cover art.");
}

function publicUser(user) {
  return {
    id: user._id,
    email: user.email,
    displayName: user.displayName,
    publicId: user.publicId
  };
}

function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, JWT_SECRET, { expiresIn: "7d" });
}

async function authRequired(req, res, next) {
  try {
    if (!JWT_SECRET) return res.status(500).json({ error: "Server authentication is not configured" });
    const token = req.cookies?.gaming_catalog_token;
    if (!token) return res.status(401).json({ error: "Please log in" });
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: "Please log in" });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Please log in" });
  }
}

function setAuthCookie(res, token) {
  res.cookie("gaming_catalog_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function cleanGameBody(body) {
  const dateValue = (value) => value ? new Date(value) : null;
  return {
    title: body.title,
    platform: body.platform,
    genre: body.genre || "",
    releaseYear: body.releaseYear === "" || body.releaseYear == null ? null : Number(body.releaseYear),
    hoursPlayed: body.hoursPlayed === "" || body.hoursPlayed == null ? 0 : Number(body.hoursPlayed),
    rating: body.rating === "" || body.rating == null ? 0 : Number(body.rating),
    priority: body.priority || "Medium",
    progress: body.progress === "" || body.progress == null ? 0 : Number(body.progress),
    dateStarted: dateValue(body.dateStarted),
    dateCompleted: dateValue(body.dateCompleted),
    notes: body.notes || "",
    status: body.status || "Not Started",
    coverUrl: body.coverUrl || ""
  };
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Gaming Catalog Tracker API is running" });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const displayName = String(req.body.displayName || "").trim();
    if (!email || !password || !displayName) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters" });
    if (await User.findOne({ email })) return res.status(409).json({ error: "Email is already registered" });
    const user = await User.create({
      email,
      displayName,
      passwordHash: await bcrypt.hash(password, 12),
      publicId: crypto.randomBytes(12).toString("hex")
    });
    setAuthCookie(res, signToken(user));
    res.status(201).json(publicUser(user));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    setAuthCookie(res, signToken(user));
    res.json(publicUser(user));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("gaming_catalog_token", { httpOnly: true, sameSite: "lax" });
  res.json({ ok: true });
});

app.get("/api/auth/me", authRequired, (req, res) => {
  res.json(publicUser(req.user));
});

app.get("/api/public/:publicId", async (req, res) => {
  try {
    const user = await User.findOne({ publicId: req.params.publicId });
    if (!user) return res.status(404).json({ error: "Shared collection not found" });
    const games = await Game.find({ owner: user._id }).sort({ createdAt: -1 });
    res.json({ displayName: user.displayName, games });
  } catch {
    res.status(500).json({ error: "Failed to get shared collection" });
  }
});

app.get("/api/games/search-metadata", authRequired, async (req, res) => {
  res.json(await searchGameMetadata(req.query.q));
});

app.get("/api/games/export.json", authRequired, async (req, res) => {
  const games = await Game.find({ owner: req.user._id }).sort({ title: 1 });
  res.setHeader("Content-Disposition", "attachment; filename=\"gaming-catalog.json\"");
  res.json(games);
});

app.get("/api/games/export.csv", authRequired, async (req, res) => {
  const games = await Game.find({ owner: req.user._id }).sort({ title: 1 });
  const fields = [
    "title", "platform", "genre", "releaseYear", "status", "hoursPlayed", "rating",
    "priority", "progress", "dateStarted", "dateCompleted", "notes", "coverUrl"
  ];
  const lines = [fields.map(csvEscape).join(","), ...games.map((game) =>
    fields.map((field) => {
      const value = game[field];
      if (value instanceof Date) return csvEscape(value.toISOString().slice(0, 10));
      return csvEscape(value);
    }).join(",")
  )];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=\"gaming-catalog.csv\"");
  res.send(lines.join("\n"));
});

app.post("/api/games/import", authRequired, async (req, res) => {
  try {
    let entries = Array.isArray(req.body.games) ? req.body.games : null;
    if (!entries && typeof req.body.csv === "string") {
      entries = parseGameCsv(req.body.csv);
    }
    if (!entries) return res.status(400).json({ error: "Provide a games array or CSV text" });

    let imported = 0;
    let skipped = 0;
    for (const entry of entries) {
      if (!String(entry.title || "").trim() || !String(entry.platform || "").trim()) {
        skipped += 1;
        continue;
      }
      const game = new Game({ ...cleanGameBody(entry), owner: req.user._id });
      await game.validate();
      if (!game.coverUrl) game.coverUrl = await findGameCover(game.title);
      initializeGameExperience(game, true);
      await game.save();
      imported += 1;
    }
    if (imported === 0) {
      return res.status(400).json({
        error: "No importable games found. Include a title or game column; Steam library CSVs are supported."
      });
    }
    res.status(201).json({ imported, skipped });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/api/games/stats", authRequired, async (req, res) => {
  try {
    const games = await Game.find({ owner: req.user._id });
    const total = games.length;
    const countStatus = (status) => games.filter((game) => game.status === status).length;
    const platformCounts = games.reduce((counts, game) => {
      counts[game.platform] = (counts[game.platform] || 0) + 1;
      return counts;
    }, {});
    const genreCounts = games.reduce((counts, game) => {
      String(game.genre || "").split(",").map((genre) => genre.trim()).filter(Boolean).forEach((genre) => {
        counts[genre] = (counts[genre] || 0) + 1;
      });
      return counts;
    }, {});
    const mostCommon = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "None";
    res.json({
      total,
      experiencePoints: games.reduce((sum, game) => sum + (Number(game.xpAwarded) || 0), 0),
      playing: countStatus("Playing"),
      completed: countStatus("Completed"),
      notStarted: countStatus("Not Started"),
      wishlist: countStatus("Wishlist"),
      paused: countStatus("Paused"),
      retired: countStatus("Retired"),
      completionPercent: total ? Math.round((countStatus("Completed") / total) * 100) : 0,
      hoursPlayed: games.reduce((sum, game) => sum + (Number(game.hoursPlayed) || 0), 0),
      mostPlayedPlatform: mostCommon(platformCounts),
      mostCommonGenre: mostCommon(genreCounts),
      recent: games
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5)
        .map((game) => ({ id: game._id, title: game.title, status: game.status }))
    });
  } catch {
    res.status(500).json({ error: "Failed to get collection statistics" });
  }
});

app.get("/api/games", authRequired, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 100));
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "All");
    const platform = String(req.query.platform || "All");
    const genre = String(req.query.genre || "All");
    const sort = String(req.query.sort || "recent");
    const query = { owner: req.user._id };
    if (search) query.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (status !== "All") query.status = status;
    if (platform !== "All") query.platform = platform;
    if (genre !== "All") query.genre = { $regex: `^${genre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" };

    const sortMap = {
      title: { title: 1 },
      titleDesc: { title: -1 },
      recent: { createdAt: -1 },
      oldest: { createdAt: 1 },
      rating: { rating: -1 },
      hours: { hoursPlayed: -1 },
      platform: { platform: 1, title: 1 },
      status: { status: 1, title: 1 }
    };
    const [games, total] = await Promise.all([
      Game.find(query).sort(sortMap[sort] || sortMap.recent).skip((page - 1) * limit).limit(limit),
      Game.countDocuments(query)
    ]);
    res.json({ games, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch {
    res.status(500).json({ error: "Failed to get games" });
  }
});

app.post("/api/games/covers/fill-missing", authRequired, async (req, res) => {
  try {
    const games = await Game.find({
      owner: req.user._id,
      $or: [{ coverUrl: "" }, { coverUrl: null }, { coverUrl: { $exists: false } }]
    });
    let updated = 0;
    let nextIndex = 0;
    const worker = async () => {
      while (nextIndex < games.length) {
        const game = games[nextIndex];
        nextIndex += 1;
        const coverUrl = await findGameCover(game.title);
        if (!coverUrl) continue;
        game.coverUrl = coverUrl;
        await game.save();
        updated += 1;
      }
    };
    const workerCount = Math.min(3, games.length);
    const results = await Promise.allSettled(
      Array.from({ length: workerCount }, () => worker())
    );
    const failedWorker = results.find((result) => result.status === "rejected");
    if (failedWorker) throw failedWorker.reason;
    res.json({ checked: games.length, updated });
  } catch (error) {
    console.error("Failed to fill missing game covers:", error);
    res.status(500).json({ error: "Failed to fill missing game covers" });
  }
});

app.post("/api/games", authRequired, async (req, res) => {
  try {
    const game = new Game({ ...cleanGameBody(req.body), owner: req.user._id });
    await game.validate();
    const duplicate = await Game.findOne({ owner: req.user._id, title: { $regex: `^${game.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } });
    if (duplicate) return res.status(409).json({ error: "This game is already in your collection", existingId: duplicate._id });
    if (!game.coverUrl) game.coverUrl = await findGameCover(game.title);
    initializeGameExperience(game);
    res.status(201).json(await game.save());
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put("/api/games/:id", authRequired, async (req, res) => {
  try {
    const game = await Game.findOne({ _id: req.params.id, owner: req.user._id });
    if (!game) return res.status(404).json({ error: "Game not found" });
    if (!game.xpTrackingInitialized) initializeGameExperience(game, true);
    const changedTitle = Object.hasOwn(req.body, "title") && req.body.title !== game.title;
    Object.assign(game, cleanGameBody({ ...game.toObject(), ...req.body }));
    await game.validate();
    creditGameExperience(game);
    if (changedTitle || (!game.coverUrl && req.body.coverUrl === undefined)) {
      game.coverUrl = await findGameCover(game.title);
    }
    res.json(await game.save());
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete("/api/games/:id", authRequired, async (req, res) => {
  try {
    const game = await Game.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!game) return res.status(404).json({ error: "Game not found" });
    res.json({ message: "Game deleted successfully" });
  } catch {
    res.status(400).json({ error: "Failed to delete game" });
  }
});

mongoose.connect(process.env.MONGODB_URI, { dbName: "gamingCatalog" })
  .then(() => console.log("Connected to MongoDB"))
  .catch((error) => console.error("MongoDB connection error:", error));

if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../client/dist")));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(__dirname, "../client/dist/index.html"));
  });
}

mongoose.connection.once("open", () => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
});
