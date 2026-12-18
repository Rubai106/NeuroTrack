const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildCoachResponse, detectIntent } = require('../src/services/coachCore');
const { buildRevisionPlan, weaknessScoreOf } = require('../src/services/revisionPlannerService');
const { nextStreak, getLevelFromXP } = require('../src/services/gamificationCore');
const { runPredictionEngine } = require('../src/engines/predictionEngine');
const { decayedLoad } = require('../src/engines/stateEngine');

const now = new Date('2026-12-18T10:00:00');
const snap = {
  now,
  sessions: [
    { subject: 'Mathematics', topic: 'Integration', durationMinutes: 60, focusQuality: 6, date: new Date('2026-12-18T08:00') },
    { subject: 'Physics', topic: 'Optics', durationMinutes: 45, focusQuality: 8, date: new Date('2026-12-08T08:00') },
  ],
  weaknesses: [
    { subject: 'Mathematics', topic: 'Integration', totalAttempts: 10, wrongAttempts: 8, studyWeightHours: 1 },
    { subject: 'Physics', topic: 'Optics', totalAttempts: 10, wrongAttempts: 2, studyWeightHours: 5 },
  ],
  goals: [{ title: '2h daily', type: 'daily', targetMinutes: 120, currentMinutes: 60 }],
  user: { currentStreak: 3, longestStreak: 9, examDate: new Date('2026-12-28T00:00') },
};
const empty = { now, sessions: [], weaknesses: [], goals: [], user: {} };

test('intent routing does not misfire on substrings', () => {
  assert.equal(detectIntent('this week, how am I doing?', snap), 'progress');
  assert.equal(detectIntent('what is pomodoro?', snap), 'technique');
  assert.equal(detectIntent('hi', snap), 'greeting');
  assert.equal(detectIntent('hi, what should I study next?', snap), 'what_next');
});

test('coach covers promised intents', () => {
  assert.equal(buildCoachResponse('make me a revision plan', snap).intent, 'revision_plan');
  assert.equal(buildCoachResponse('I feel demotivated', snap).intent, 'motivation');
  assert.equal(buildCoachResponse('what are my weak topics?', snap).intent, 'weakness');
  assert.equal(buildCoachResponse('how are my goals going?', snap).intent, 'goals');
  assert.equal(buildCoachResponse('how is mathematics going?', snap).intent, 'subject');
  assert.equal(buildCoachResponse('when is my exam?', snap).intent, 'exam');
});

test('what-next names the weakest topic with its score', () => {
  const r = buildCoachResponse('what should I study next?', snap);
  assert.match(r.text, /Integration/);
  assert.match(r.text, new RegExp(`${weaknessScoreOf(snap.weaknesses[0])}/100`));
});

test('empty data gets an honest no-data answer, not invented stats', () => {
  const r = buildCoachResponse('what should I study next?', empty);
  assert.match(r.text, /don't have any study data/);
  assert.doesNotMatch(r.text, /recently\./);
});

test('revision plan is spaced, dated and capped by exam', () => {
  const plan = buildRevisionPlan(snap.weaknesses, { examDate: snap.user.examDate, today: now });
  assert.ok(plan.items.length > 0);
  assert.ok(plan.items.every((i) => i.scheduledDate < snap.user.examDate));
  const integrationDays = plan.items.filter((i) => i.topic === 'Integration')
    .map((i) => i.scheduledDate.toISOString().slice(0, 10));
  assert.deepEqual(integrationDays, ['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-25']);
});

test('revision plan with no weaknesses is empty, emergency near exam', () => {
  assert.equal(buildRevisionPlan([], { today: now }).items.length, 0);
  const plan = buildRevisionPlan(snap.weaknesses, { examDate: new Date('2026-12-20'), today: now });
  assert.equal(plan.mode, 'emergency');
});

test('streak XP gate: same day is not a new day', () => {
  assert.deepEqual(nextStreak(new Date('2026-12-18'), 3, now), { streak: 3, isNewDay: false });
  assert.deepEqual(nextStreak(new Date('2026-12-17'), 3, now), { streak: 4, isNewDay: true });
  assert.deepEqual(nextStreak(new Date('2026-12-10'), 3, now), { streak: 1, isNewDay: true });
  assert.deepEqual(nextStreak(null, 0, now), { streak: 1, isNewDay: true });
});

test('new subject readiness starts low and is earned', async () => {
  const profile = { subjectReadiness: [] };
  await runPredictionEngine(profile, { subject: 'Chemistry' });
  assert.equal(profile.subjectReadiness[0].score, 10);
  await runPredictionEngine(profile, { subject: 'Chemistry' });
  assert.ok(profile.subjectReadiness[0].score > 10 && profile.subjectReadiness[0].score < 30);
});

test('cognitive load decays with rest', () => {
  const profile = { cognitiveLoad: 90, updatedAt: new Date(now - 5 * 3600000) };
  assert.equal(decayedLoad(profile, now), 50);
  assert.equal(decayedLoad({ cognitiveLoad: 10, updatedAt: new Date(now - 24 * 3600000) }, now), 0);
});

test('levels are monotonic in XP', () => {
  assert.equal(getLevelFromXP(0), 1);
  assert.ok(getLevelFromXP(8000) > getLevelFromXP(100));
});
