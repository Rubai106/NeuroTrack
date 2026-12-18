/**
 * Smart Revision Planner (pure, no DB access).
 * Builds a spaced-repetition schedule from the caller's own weakness
 * entries. Previously this required a non-existent RevisionPlan model and
 * queried WeaknessEntry unscoped (every user's data); it was dead code.
 * Callers must pass only the requesting user's entries.
 */
const SPACED_INTERVALS = [1, 3, 7, 14, 30];

const weaknessScoreOf = (w) => {
  const errorRate = w.totalAttempts > 0 ? w.wrongAttempts / w.totalAttempts : 0.5;
  const studyPenalty = Math.max(0, 1 - (w.studyWeightHours || 0) / 10);
  return Math.round(Math.min(100, errorRate * 60 + studyPenalty * 40));
};

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

/**
 * @param {Array} weaknesses caller's weakness entries
 * @param {object} opts { examDate, mode: 'normal'|'emergency', today, subjects }
 * @returns {{items: Array, daysAvailable: number, mode: string}}
 */
const buildRevisionPlan = (weaknesses = [], opts = {}) => {
  const today = startOfDay(opts.today || new Date());
  const exam = opts.examDate ? startOfDay(opts.examDate) : null;
  const horizon = exam && exam >= today ? exam : new Date(today.getTime() + 14 * 86400000);
  const daysAvailable = Math.max(1, Math.round((horizon - today) / 86400000));
  const mode = opts.mode === 'emergency' || (exam && daysAvailable <= 3) ? 'emergency' : 'normal';

  const prioritized = (weaknesses || [])
    .filter((w) => !opts.subjects || opts.subjects.includes(w.subject))
    .map((w) => ({ ...w, weaknessScore: weaknessScoreOf(w) }))
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, mode === 'emergency' ? 6 : 10);

  const items = [];
  prioritized.forEach((w, index) => {
    const offsets = mode === 'emergency'
      ? [0, 1, 2].filter((d) => d < daysAvailable || d === 0)
      : [0, ...SPACED_INTERVALS].filter((d) => d < daysAvailable);
    // Stagger topics so no single day carries every topic's first review.
    const stagger = prioritized.length > 3 ? Math.floor(index / 3) : 0;
    [...new Set(offsets)].forEach((offset, repetition) => {
      const day = Math.min(offset + (repetition === 0 ? stagger : 0), daysAvailable - 1);
      const scheduledDate = new Date(today.getTime() + day * 86400000);
      items.push({
        subject: w.subject,
        topic: w.topic,
        scheduledDate,
        durationMinutes: w.weaknessScore > 70 ? 60 : w.weaknessScore > 40 ? 45 : 30,
        priority: w.weaknessScore > 70 ? 'high' : w.weaknessScore > 40 ? 'medium' : 'low',
        weaknessScore: w.weaknessScore,
        repetitionNumber: repetition + 1,
      });
    });
  });

  // De-duplicate same topic on same day (stagger can collide with intervals).
  const seen = new Set();
  const deduped = items.filter((i) => {
    const key = `${i.subject}|${i.topic}|${i.scheduledDate.toDateString()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => a.scheduledDate - b.scheduledDate || b.weaknessScore - a.weaknessScore);

  return { items: deduped, daysAvailable, mode, examDate: exam };
};

module.exports = { buildRevisionPlan, weaknessScoreOf, SPACED_INTERVALS };
