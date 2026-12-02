require("dotenv").config();
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const Game = require("./models/Game");
const { findGameCover } = require("./services/gameArtwork");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

mongoose.connect(process.env.MONGODB_URI, { dbName: "gamingCatalog" })
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

if (!process.env.STEAMGRIDDB_API_KEY) {
  console.warn("STEAMGRIDDB_API_KEY is missing. Games will save without cover art.");
}

// Health route
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Gaming Catalog Tracker API is running"
  });
});

// Get all games
app.get("/api/games", async (req, res) => {
  try {
    const games = await Game.find();
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: "Failed to get games" });
  }
});

// Add a game and look up its cover art automatically
app.post("/api/games", async (req, res) => {
  try {
    const { title, platform, genre, status } = req.body;
    const game = new Game({ title, platform, genre, status });
    await game.validate();
    game.coverUrl = await findGameCover(game.title);
    const savedGame = await game.save();
    res.status(201).json(savedGame);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Edit a game. If its title changes, or it has no cover yet, try fetching art.
app.put("/api/games/:id", async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }

    const changedTitle = Object.hasOwn(req.body, "title") &&
      req.body.title !== game.title;

    for (const field of ["title", "platform", "genre", "status"]) {
      if (Object.hasOwn(req.body, field)) game[field] = req.body[field];
    }
    await game.validate();
    if (changedTitle || !game.coverUrl) {
      game.coverUrl = await findGameCover(game.title);
    }

    const updated = await game.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a game
app.delete("/api/games/:id", async (req, res) => {
  try {
    const game = await Game.findByIdAndDelete(req.params.id);
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    res.json({ message: "Game deleted successfully" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Serve the React production build on Render.
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../client/dist")));
}

// Wait for MongoDB before starting the server (same as existing application).
mongoose.connection.once("open", () => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
});
