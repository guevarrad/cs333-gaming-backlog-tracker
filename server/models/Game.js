const mongoose = require("mongoose");

const gameSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  title: { type: String, required: true },
  platform: { type: String, required: true },
  genre: { type: String, default: "" },
  releaseYear: { type: Number, min: 1950, max: 2100, default: null },
  hoursPlayed: { type: Number, min: 0, default: 0 },
  rating: { type: Number, min: 0, max: 5, default: 0 },
  priority: {
    type: String,
    enum: ["Low", "Medium", "High"],
    default: "Medium"
  },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  dateStarted: { type: Date, default: null },
  dateCompleted: { type: Date, default: null },
  notes: { type: String, default: "" },
  status: {
    type: String,
    enum: ["Not Started", "Wishlist", "Playing", "Paused", "Completed", "Retired"],
    default: "Not Started"
  },
  coverUrl: { type: String, default: "" },
  xpTrackingInitialized: { type: Boolean, default: false },
  xpHoursCredited: { type: Number, min: 0, default: 0 },
  xpCompletionAwarded: { type: Boolean, default: false },
  xpAwarded: { type: Number, min: 0, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Game", gameSchema);
