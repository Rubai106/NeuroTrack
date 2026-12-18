/**
 * Cognitive load rises with session length/interruptions and decays
 * with rest: ~8 points per hour since the profile was last updated.
 * (Previously load only ever increased, so every user eventually
 * sat in BurnoutPhase forever.)
 */
const DECAY_PER_HOUR = 8;

function decayedLoad(profile, now = new Date()) {
  const last = profile.updatedAt ? new Date(profile.updatedAt) : null;
  const hours = last ? Math.max(0, (now - last) / 3600000) : 0;
  return Math.max(0, (profile.cognitiveLoad || 0) - hours * DECAY_PER_HOUR);
}

async function runStateEngine(profile, sessionData, now = new Date()) {
  let loadIncrease = (sessionData.durationMinutes || 0) / 10;
  if (sessionData.interruptionCount > 0) {
    loadIncrease += sessionData.interruptionCount * 2;
  }
  loadIncrease = loadIncrease / (profile.momentumIndex || 1);

  profile.cognitiveLoad = Math.min(100, decayedLoad(profile, now) + loadIncrease);

  if (profile.cognitiveLoad > 85) profile.currentState = 'BurnoutPhase';
  else if (profile.cognitiveLoad < 30) profile.currentState = 'Recovery';
  else profile.currentState = 'DeepFocus';

  return profile;
}

module.exports = { runStateEngine, decayedLoad, DECAY_PER_HOUR };
