/**
 * Pure gamification rules (no DB): XP values, levels, badges, streak
 * transitions. gamificationService applies them; tests import this
 * directly so they run without a database or installed dependencies.
 */
const XP = { sessionCompleted: 20, pomodoroCompleted: 10, goalAchieved: 50, streakDay: 15, quizCompleted: 25, noteAdded: 5, reviewCompleted: 10 };
const LEVELS = [0, 100, 250, 500, 900, 1400, 2100, 3000, 4200, 5700, 7500];
const BADGES = [
  { id: 'first_session', name: 'First Step', description: 'Logged your first study session', icon: '🎯' },
  { id: 'streak_3',  name: 'Getting Started',  description: '3-day study streak',  icon: '🌱' },
  { id: 'streak_7',  name: 'Week Warrior',      description: '7-day study streak',  icon: '🔥' },
  { id: 'streak_30', name: 'Iron Discipline',   description: '30-day study streak', icon: '⚡' },
  { id: 'hours_10',  name: 'Dedicated',         description: 'Studied 10+ hours total', icon: '📚' },
  { id: 'hours_50',  name: 'Scholar',           description: 'Studied 50+ hours total', icon: '🎓' },
  { id: 'pomodoro_10', name: 'Tomato Master',   description: 'Completed 10 Pomodoros', icon: '🍅' },
  { id: 'goal_5',    name: 'Goal Getter',       description: 'Completed 5 goals', icon: '✅' },
  { id: 'notes_10',  name: 'Knowledge Base',    description: 'Created 10 notes', icon: '📝' },
  { id: 'deep_work', name: 'Deep Worker',       description: 'Completed a 90+ min session', icon: '🧠' },
];

const getLevelFromXP = (xp) => {
  for (let i = LEVELS.length - 1; i >= 0; i--) if (xp >= LEVELS[i]) return i + 1;
  return 1;
};

/** Pure streak transition; isNewDay gates the once-per-day streak XP. */
const nextStreak = (lastStudyDate, currentStreak, today = new Date()) => {
  const t = new Date(today); t.setHours(0, 0, 0, 0);
  if (!lastStudyDate) return { streak: 1, isNewDay: true };
  const last = new Date(lastStudyDate); last.setHours(0, 0, 0, 0);
  const diff = Math.round((t - last) / 86400000);
  if (diff <= 0) return { streak: Math.max(currentStreak || 0, 1), isNewDay: false };
  if (diff === 1) return { streak: (currentStreak || 0) + 1, isNewDay: true };
  return { streak: 1, isNewDay: true };
};

module.exports = { XP, LEVELS, BADGES, getLevelFromXP, nextStreak };
