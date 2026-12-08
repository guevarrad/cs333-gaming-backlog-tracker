const assert = require("node:assert/strict");
const test = require("node:test");
const { creditGameExperience, initializeGameExperience } = require("../services/gameExperience");

test("imported play history initializes without granting XP", () => {
  const game = { hoursPlayed: 48, status: "Completed" };

  assert.equal(initializeGameExperience(game, true), 0);
  assert.equal(creditGameExperience(game), 0);
  assert.equal(game.xpHoursCredited, 48);
  assert.equal(game.xpCompletionAwarded, true);
  assert.equal(game.xpAwarded, 0);
});

test("manual progress grants XP once for new hours and a first completion", () => {
  const game = { hoursPlayed: 5, status: "Playing" };

  assert.equal(initializeGameExperience(game), 50);
  game.hoursPlayed = 8;
  assert.equal(creditGameExperience(game), 30);
  game.status = "Completed";
  assert.equal(creditGameExperience(game), 100);
  assert.equal(creditGameExperience(game), 0);
  assert.equal(game.xpAwarded, 180);
});

test("legacy play history is treated as a baseline before future XP", () => {
  const game = { hoursPlayed: 12, status: "Playing" };

  assert.equal(initializeGameExperience(game, true), 0);
  game.hoursPlayed = 13;
  assert.equal(creditGameExperience(game), 10);
  game.hoursPlayed = 12;
  assert.equal(creditGameExperience(game), 0);
  game.hoursPlayed = 13;
  assert.equal(creditGameExperience(game), 0);
  assert.equal(game.xpAwarded, 10);
});
