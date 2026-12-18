const StudySession = require('../models/StudySession');
const WeaknessEntry = require('../models/WeaknessEntry');
const Goal = require('../models/Goal');
const User = require('../models/User');
const mongoose = require('mongoose');
const { buildCoachResponse } = require('./coachCore');

/**
 * Rule-based coach: fetches the user's own data and routes the message
 * through coachCore's intent logic. Not an LLM; no external API.
 */
const getCoachResponse = async (userId, message) => {
  const uid = new mongoose.Types.ObjectId(userId);
  const thirtyAgo = new Date(); thirtyAgo.setDate(thirtyAgo.getDate() - 30);
  const [sessions, weaknesses, goals, user] = await Promise.all([
    StudySession.find({ userId: uid, date: { $gte: thirtyAgo } }).sort({ date: -1 }).lean(),
    WeaknessEntry.find({ userId: uid }).lean(),
    Goal.find({ userId: uid, status: 'active' }).lean(),
    User.findById(userId).lean(),
  ]);
  return buildCoachResponse(message, { sessions, weaknesses, goals, user });
};

module.exports = { getCoachResponse };
