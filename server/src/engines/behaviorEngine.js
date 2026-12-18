const StudySession = require('../models/StudySession');

async function runBehaviorEngine(userId, profile) {
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

  const sessions = await StudySession.find({
    userId,
    date: { $gte: fourteenDaysAgo }
  })
    .select('durationMinutes date')
    .lean();

  const totalMinutes = sessions.reduce((s, x) => s + (x.durationMinutes || 0), 0);
  const dailyAverageHours = totalMinutes / 60 / 14;
  profile.momentumIndex = Math.min(2, 1.0 + dailyAverageHours * 0.1);

  // Consistency = share of the last 14 days with at least one session.
  // (Previously +2 per session, which only ever inflated toward 100.)
  const studiedDays = new Set(sessions.map((s) => new Date(s.date).toDateString())).size;
  profile.consistencyScore = Math.round((studiedDays / 14) * 100);

  return profile;
}

module.exports = { runBehaviorEngine };
