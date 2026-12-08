function initializeGameExperience(game, imported = false) {
  const hoursPlayed = Math.floor(Number(game.hoursPlayed) || 0);
  const completed = game.status === "Completed";
  const experienceAwarded = imported ? 0 : hoursPlayed * 10 + (completed ? 100 : 0);
  game.xpTrackingInitialized = true;
  game.xpHoursCredited = hoursPlayed;
  game.xpCompletionAwarded = completed;
  game.xpAwarded = (Number(game.xpAwarded) || 0) + experienceAwarded;
  return experienceAwarded;
}

function creditGameExperience(game) {
  if (!game.xpTrackingInitialized) return initializeGameExperience(game, true);

  const hoursPlayed = Math.floor(Number(game.hoursPlayed) || 0);
  const creditedHours = Math.max(0, Number(game.xpHoursCredited) || 0);
  let experienceAwarded = 0;

  if (hoursPlayed > creditedHours) {
    experienceAwarded += (hoursPlayed - creditedHours) * 10;
    game.xpHoursCredited = hoursPlayed;
  }
  if (game.status === "Completed" && !game.xpCompletionAwarded) {
    experienceAwarded += 100;
    game.xpCompletionAwarded = true;
  }
  game.xpAwarded = (Number(game.xpAwarded) || 0) + experienceAwarded;
  return experienceAwarded;
}

module.exports = { creditGameExperience, initializeGameExperience };
