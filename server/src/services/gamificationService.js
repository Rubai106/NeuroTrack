const User = require('../models/User');
const StudySession = require('../models/StudySession');
const Note = require('../models/Note');
const Goal = require('../models/Goal');
const { XP, LEVELS, BADGES, getLevelFromXP, nextStreak } = require('./gamificationCore');



const awardXP = async (userId, action, count = 1) => {
  const earned = (XP[action] || 0) * count;
  if (!earned) return null;
  const user = await User.findById(userId);
  if (!user) return null;
  user.xp += earned;
  user.level = getLevelFromXP(user.xp);
  await user.save();
  return { earned, total: user.xp, level: user.level };
};

const checkAndAwardBadges = async (userId) => {
  const user = await User.findById(userId);
  if (!user) return [];
  const earned = user.badges.map(b => b.id);
  const newBadges = [];

  const [sessionCount, noteCount, completedGoals, agg, pomAgg, deepWork] = await Promise.all([
    StudySession.countDocuments({ userId }),
    Note.countDocuments({ userId }),
    Goal.countDocuments({ userId, isCompleted: true }),
    StudySession.aggregate([{ $match: { userId: user._id } }, { $group: { _id: null, mins: { $sum: '$durationMinutes' }, pomos: { $sum: '$pomodoroCount' } } }]),
    StudySession.countDocuments({ userId, pomodoroCount: { $gt: 0 } }),
    StudySession.countDocuments({ userId, durationMinutes: { $gte: 90 } })
  ]);

  const totalMins = agg[0]?.mins || 0;
  const totalPomos = agg[0]?.pomos || 0;

  const checks = [
    { id: 'first_session', cond: sessionCount >= 1 },
    { id: 'streak_3',      cond: user.currentStreak >= 3 },
    { id: 'streak_7',      cond: user.currentStreak >= 7 },
    { id: 'streak_30',     cond: user.currentStreak >= 30 },
    { id: 'hours_10',      cond: totalMins >= 600 },
    { id: 'hours_50',      cond: totalMins >= 3000 },
    { id: 'pomodoro_10',   cond: totalPomos >= 10 },
    { id: 'goal_5',        cond: completedGoals >= 5 },
    { id: 'notes_10',      cond: noteCount >= 10 },
    { id: 'deep_work',     cond: deepWork >= 1 },
  ];

  for (const c of checks) {
    if (c.cond && !earned.includes(c.id)) {
      const badge = BADGES.find(b => b.id === c.id);
      if (badge) { user.badges.push({ ...badge, earnedAt: new Date() }); newBadges.push(badge); }
    }
  }

  if (newBadges.length) await user.save();
  return newBadges;
};


const updateStreak = async (userId) => {
  const user = await User.findById(userId);
  if (!user) return 0;
  const today = new Date(); today.setHours(0,0,0,0);
  const { streak, isNewDay } = nextStreak(user.lastStudyDate, user.currentStreak, today);
  user.currentStreak = streak;
  user.lastStudyDate = today;
  user.longestStreak = Math.max(user.longestStreak, user.currentStreak);
  await user.save();
  // Streak XP once per day, not once per session.
  if (isNewDay) await awardXP(userId, 'streakDay');
  return user.currentStreak;
};

module.exports = { awardXP, checkAndAwardBadges, updateStreak, nextStreak, getLevelFromXP, BADGES, LEVELS, XP };
