const { asyncWrapper } = require('../middleware/errorHandler');
const { getDashboardStats, getStudyHoursByRange, getSubjectDistribution, getHeatmapData, getBestStudyTime, detectBurnout } = require('../services/analyticsService');
const { generateInsights, generateDailyBrief, getReviewQueue } = require('../services/insightsService');
const WeaknessEntry = require('../models/WeaknessEntry');
const { awardXP } = require('../services/gamificationService');
const { AppError } = require('../middleware/errorHandler');

const getDashboard = asyncWrapper(async (req, res) => {
  const data = await getDashboardStats(req.user._id);
  res.json({ success: true, data });
});

const getChartData = asyncWrapper(async (req, res) => {
  const days = parseInt(req.query.days) || 30;
  const [hours, subjects] = await Promise.all([
    getStudyHoursByRange(req.user._id, days),
    getSubjectDistribution(req.user._id, days)
  ]);
  res.json({ success: true, data: { hours, subjects } });
});

const getHeatmap = asyncWrapper(async (req, res) => {
  const data = await getHeatmapData(req.user._id);
  res.json({ success: true, data });
});

const getBestTime = asyncWrapper(async (req, res) => {
  const data = await getBestStudyTime(req.user._id);
  res.json({ success: true, data });
});

const getBurnout = asyncWrapper(async (req, res) => {
  const data = await detectBurnout(req.user._id);
  res.json({ success: true, data });
});

const getInsights = asyncWrapper(async (req, res) => {
  const data = await generateInsights(req.user._id);
  res.json({ success: true, data });
});

const getDailyBrief = asyncWrapper(async (req, res) => {
  const data = await generateDailyBrief(req.user._id);
  res.json({ success: true, data });
});

const getReviewQueueHandler = asyncWrapper(async (req, res) => {
  const data = await getReviewQueue(req.user._id);
  res.json({ success: true, data });
});

const completeReview = asyncWrapper(async (req, res) => {
  const entry = await WeaknessEntry.findOne({ _id: req.params.id, userId: req.user._id });
  if (!entry) throw new AppError('Review item not found', 404);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const last = entry.lastTestedDate ? new Date(entry.lastTestedDate) : null;
  if (last) last.setHours(0, 0, 0, 0);
  if (last && last.getTime() === today.getTime()) {
    return res.json({ success: true, data: { alreadyReviewedToday: true, xpEarned: 0 } });
  }
  entry.lastTestedDate = new Date();
  entry.confidenceScore = Math.min(100, (entry.confidenceScore || 50) + 5);
  await entry.save();
  const xp = await awardXP(req.user._id, 'reviewCompleted');
  res.json({ success: true, data: { alreadyReviewedToday: false, xpEarned: xp?.earned || 0, entry } });
});

module.exports = { getDashboard, getChartData, getHeatmap, getBestTime, getBurnout, getInsights, getDailyBrief, getReviewQueueHandler, completeReview };
