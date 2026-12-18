/**
 * Rule-based study coach core (pure functions, unit-testable).
 * Intent routing over the user's own logged data — NOT an LLM.
 * coachService fetches the snapshot; this module only reasons over it.
 */
const { buildRevisionPlan, weaknessScoreOf } = require('./revisionPlannerService');

const DAY = 86400000;
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const fmtMins = (m) => {
  m = Math.round(m || 0);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
};

function summarize(snapshot = {}) {
  const now = snapshot.now ? new Date(snapshot.now) : new Date();
  const sessions = [...(snapshot.sessions || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const weaknesses = (snapshot.weaknesses || [])
    .map((w) => ({ ...w, score: weaknessScoreOf(w) }))
    .sort((a, b) => b.score - a.score);
  const goals = snapshot.goals || [];
  const user = snapshot.user || {};
  const since = (days) => sessions.filter((s) => new Date(s.date) >= new Date(now - days * DAY));
  const sumMins = (list) => list.reduce((s, x) => s + (x.durationMinutes || 0), 0);
  const today = sessions.filter((s) => startOfDay(s.date).getTime() === startOfDay(now).getTime());
  const week = since(7);
  const prevWeek = sessions.filter((s) => {
    const t = new Date(s.date);
    return t >= new Date(now - 14 * DAY) && t < new Date(now - 7 * DAY);
  });
  const bySubject = {};
  since(14).forEach((s) => { bySubject[s.subject] = (bySubject[s.subject] || 0) + (s.durationMinutes || 0); });
  const subjects14 = Object.entries(bySubject).sort((a, b) => b[1] - a[1]);
  const recentSubjects = new Set(week.map((s) => s.subject));
  const allSubjects = [...new Set(sessions.map((s) => s.subject))];
  const neglected = allSubjects.filter((s) => !recentSubjects.has(s));
  const avgFocus = sessions.length
    ? sessions.reduce((s, x) => s + (x.focusQuality || 0), 0) / sessions.length : 0;
  const examDays = user.examDate
    ? Math.round((startOfDay(user.examDate) - startOfDay(now)) / DAY) : null;
  return {
    now, sessions, weaknesses, goals, user, today, week, prevWeek,
    todayMins: sumMins(today), weekMins: sumMins(week), prevWeekMins: sumMins(prevWeek),
    subjects14, neglected, avgFocus, examDays,
    streak: user.currentStreak || 0,
    topWeak: weaknesses[0] || null,
    studiedDaysWeek: new Set(week.map((s) => startOfDay(s.date).toDateString())).size,
  };
}

function detectIntent(rawMessage, snapshot = {}) {
  const msg = String(rawMessage || '').toLowerCase().trim();
  if (!msg) return 'empty';
  if (/(burnout|burnt out|exhausted|overwhelmed|anxious|stressed|feel(ing)? tired|so tired|need a break|rest day)/.test(msg)) return 'wellbeing';
  if (/(motivat|demotivat|procrastinat|feeling lazy|give up|encourage|keep going|lost interest)/.test(msg)) return 'motivation';
  if (/(revision plan|study plan|plan my|schedule my|spaced repetition|make (me )?a plan|plan for)/.test(msg)) return 'revision_plan';
  if (/(exam|readiness|am i ready|days (left|until)|countdown|prepared)/.test(msg)) return 'exam';
  if (/(weak|weakness|struggling|worst topic|bad at)/.test(msg)) return 'weakness';
  if (/\b(goals?|targets?)\b/.test(msg)) return 'goals';
  if (/\bstreak\b/.test(msg)) return 'streak';
  if (/\btoday\b/.test(msg) && !/(study|next|plan)/.test(msg)) return 'today';
  if (/(how am i doing|progress|performance|stats|this week|last week|improving|trend|how much have i)/.test(msg)) return 'progress';
  if (/(pomodoro|focus|distract|concentrat|technique|memori[sz]e|remember|study better|study effectively|how (do|should) i (study|revise|learn))/.test(msg)) return 'technique';
  // Subject/topic mentioned by name, e.g. "how is mathematics going?"
  const names = [
    ...new Set((snapshot.sessions || []).map((s) => s.subject)),
    ...new Set((snapshot.weaknesses || []).map((w) => w.subject)),
    ...new Set((snapshot.weaknesses || []).map((w) => w.topic)),
  ].filter((n) => n && n.length >= 3);
  const hit = names.find((n) => msg.includes(String(n).toLowerCase()));
  if (hit) return 'subject';
  if (/(what|which).*(study|revise|learn|do next)|should i study|study next|recommend|suggest|prioriti|next topic/.test(msg)) return 'what_next';
  if (/(what can you do|\bhelp\b|options|commands)/.test(msg)) return 'help';
  if (/^(hi|hello|hey|yo|sup|good (morning|afternoon|evening))\b/.test(msg)) return 'greeting';
  if (/(thank|thanks|great|awesome|nice one)/.test(msg)) return 'thanks';
  if (/^(yes|yeah|yep|sure|ok|okay|please do)\b/.test(msg)) return 'revision_plan';
  return 'general';
}

const NO_DATA = 'I don\'t have any study data for you yet, so I can\'t personalize this. Log a session (Sessions → Log session) and add a quiz result (Weakness → Log quiz result), then ask me again — my answers come from your own logged data.';

function buildCoachResponse(rawMessage, snapshot = {}) {
  const s = summarize(snapshot);
  const intent = detectIntent(rawMessage, snapshot);
  const msg = String(rawMessage || '').toLowerCase();
  const hasData = s.sessions.length > 0 || s.weaknesses.length > 0;

  switch (intent) {
    case 'empty':
      return { type: 'general', intent, text: 'Ask me something like "What should I study next?" or "How am I doing this week?"' };

    case 'greeting':
      return { type: 'greeting', intent, text: `Hey! I'm your NeuroTrack Study Coach — a rule-based assistant that answers from your own logged sessions, quiz results and goals (not an LLM).\n\nTry:\n- **"What should I study next?"**\n- **"Make me a revision plan"**\n- **"How am I doing this week?"**\n- **"What are my weak topics?"**\n- **"How are my goals going?"**` };

    case 'help':
      return { type: 'general', intent, text: 'I can answer from your data about: what to study next, weak topics, a dated revision plan, weekly progress, today\'s study time, your streak, goals, exam countdown/readiness, focus techniques, and motivation. I can\'t answer general subject questions — for those, log a quiz result and I\'ll track the topic for you.' };

    case 'thanks':
      return { type: 'general', intent, text: `Any time. ${s.todayMins > 0 ? `You've already studied ${fmtMins(s.todayMins)} today — solid.` : 'A short session today would keep your momentum going.'}` };

    case 'wellbeing': {
      const load = s.todayMins >= 240
        ? `You've already logged ${fmtMins(s.todayMins)} today, which is a lot — a real break is the productive move now.`
        : s.weekMins >= 1500
          ? `You've logged ${fmtMins(s.weekMins)} this week. That volume catches up with everyone.`
          : 'Feeling overloaded is normal, and pushing through rarely sticks.';
      return { type: 'wellbeing', intent, text: `${load}\n\n- Take a proper 15–20 minute break away from the desk\n- Keep blocks under 90 minutes, with a long break after\n- A light review session beats a forced deep-work session when you're drained\n\nYour ${s.streak}-day streak matters less than not burning out. Rest, then come back.` };
    }

    case 'motivation': {
      if (!hasData) return { type: 'motivation', intent, text: `Starting is the hardest part, and it only takes one small session. Log 15 minutes of anything today — I'll track it, start your streak, and tomorrow's "what next" gets easier.\n\n${NO_DATA}` };
      const proof = s.weekMins > 0
        ? `This week alone you've studied ${fmtMins(s.weekMins)} across ${s.studiedDaysWeek} day(s)${s.streak > 1 ? `, on a ${s.streak}-day streak` : ''}. That's real, logged proof you can do this.`
        : 'You have data logged from before, so you know you can do this — the restart is the only hard step.';
      const next = s.topWeak && s.topWeak.score > 50
        ? `Smallest useful next step: 25 minutes on **${s.topWeak.topic}** (${s.topWeak.subject}), your weakest topic right now. One Pomodoro, then decide.`
        : 'Smallest useful next step: one 25-minute Pomodoro on whatever feels lightest. Starting counts more than duration.';
      return { type: 'motivation', intent, text: `${proof}\n\n${next}` };
    }

    case 'technique':
      return { type: 'technique', intent, text: `Match the technique to the task:\n\n- **Under 30 min:** one timed sprint, phone face-down\n- **30–90 min:** Pomodoro — 25 min work, 5 min break (there's a timer on the Sessions page)\n- **90+ min:** 50/10 blocks — 50 min work, 10 min break\n- **Memorizing:** test yourself (quiz results feed your Weakness page) instead of re-reading; review at 1, 3, 7 and 14 days — ask me for a **revision plan** and I'll date it for you\n\n${s.avgFocus ? `Your logged focus averages ${s.avgFocus.toFixed(1)}/10${s.avgFocus < 6 ? ' — shorter blocks with breaks usually lift that.' : ', which is healthy.'}` : ''}` };

    case 'what_next': {
      if (!hasData) return { type: 'suggestion', intent, text: NO_DATA };
      if (s.topWeak && s.topWeak.score > 50) {
        const others = s.weaknesses.slice(1, 3).filter((w) => w.score > 50);
        return { type: 'suggestion', intent, text: `Study **${s.topWeak.topic}** (${s.topWeak.subject}) next — weakness score ${s.topWeak.score}/100${s.topWeak.totalAttempts ? ` from ${s.topWeak.wrongAttempts}/${s.topWeak.totalAttempts} wrong answers` : ''}. A 45-minute focused session, then re-test yourself and log the quiz result so I can see if it moved.${others.length ? `\n\nAfter that: ${others.map((w) => `**${w.topic}** (${w.score}/100)`).join(', ')}.` : ''}\n\nAsk me to **make a revision plan** and I'll spread these over the coming days.` };
      }
      if (s.neglected.length) {
        return { type: 'suggestion', intent, text: `No critical weak topics right now. **${s.neglected[0]}** hasn't been touched in 7+ days — a 30–45 minute review there prevents a gap forming.${s.subjects14.length ? `\n\nYour last 14 days: ${s.subjects14.map(([n, m]) => `${n} ${fmtMins(m)}`).join(' · ')}.` : ''}` };
      }
      const least = s.subjects14[s.subjects14.length - 1];
      return { type: 'suggestion', intent, text: least
        ? `You're balanced across subjects with no critical weaknesses. **${least[0]}** has the least time in the last 14 days (${fmtMins(least[1])}), so a review session there keeps things even.`
        : 'Log a session or a quiz result first, then I can point you at the right topic.' };
    }

    case 'weakness': {
      if (!s.weaknesses.length) return { type: 'analysis', intent, text: 'No quiz results logged yet, so I can\'t detect weak topics. Add one on the Weakness page (subject, topic, score) and I\'ll rank your topics by error rate and study time.' };
      const lines = s.weaknesses.slice(0, 5).map((w, i) =>
        `${i + 1}. **${w.topic}** (${w.subject}) — ${w.score}/100${w.totalAttempts ? `, ${w.wrongAttempts}/${w.totalAttempts} wrong` : ', not tested yet'}`);
      return { type: 'analysis', intent, text: `Your weakest topics, ranked by quiz errors and study time:\n\n${lines.join('\n')}\n\nAsk me to **make a revision plan** to schedule reviews for these.` };
    }

    case 'progress': {
      if (!s.sessions.length) return { type: 'analysis', intent, text: NO_DATA };
      const delta = s.prevWeekMins > 0
        ? ` (${s.weekMins >= s.prevWeekMins ? 'up' : 'down'} ${Math.abs(Math.round(((s.weekMins - s.prevWeekMins) / s.prevWeekMins) * 100))}% vs last week's ${fmtMins(s.prevWeekMins)})`
        : '';
      return { type: 'analysis', intent, text: `Here's where you stand:\n\n- **This week:** ${fmtMins(s.weekMins)} over ${s.studiedDaysWeek} day(s)${delta}\n- **Today:** ${fmtMins(s.todayMins)}\n- **Streak:** ${s.streak} day(s)${s.user.longestStreak ? ` (best ${s.user.longestStreak})` : ''}\n- **Average focus:** ${s.avgFocus.toFixed(1)}/10\n- **Weak topics:** ${s.weaknesses.length ? s.weaknesses.slice(0, 3).map((w) => `${w.topic} (${w.score}/100)`).join(', ') : 'none detected yet — log quiz results to enable this'}\n\n${s.studiedDaysWeek >= 5 ? 'That consistency is exactly what compounds. Keep the rhythm.' : s.studiedDaysWeek >= 3 ? 'Decent rhythm — one or two more study days a week would move this a lot.' : 'Consistency is the lever right now: short daily sessions beat occasional marathons.'}` };
    }

    case 'today':
      return { type: 'analysis', intent, text: s.todayMins > 0
        ? `You've studied **${fmtMins(s.todayMins)}** today across ${s.today.length} session(s): ${[...new Set(s.today.map((x) => x.subject))].join(', ')}.${s.goals.length ? `\n\nActive goals: ${s.goals.map((g) => `"${g.title}" ${Math.min(100, Math.round(((g.currentMinutes || 0) / g.targetMinutes) * 100))}%`).join(' · ')}` : ''}`
        : `Nothing logged today yet.${s.streak > 0 ? ` Your ${s.streak}-day streak is on the line — even 15 minutes keeps it alive.` : ' A short first session today starts a streak.'} Ask me **what to study next** if you want a target.` };

    case 'streak':
      return { type: 'analysis', intent, text: s.streak > 0
        ? `You're on a **${s.streak}-day streak**${s.user.longestStreak ? ` (your best is ${s.user.longestStreak})` : ''}. ${s.todayMins > 0 ? 'Today is already logged, so it\'s safe.' : 'Nothing logged today yet — one session keeps it alive.'}`
        : 'No active streak right now. Log a session today to start one — streaks build from single days.' };

    case 'goals': {
      if (!s.goals.length) return { type: 'analysis', intent, text: 'You have no active goals. Create one on the Goals page (daily, weekly, monthly or exam) and I\'ll track progress against your logged minutes.' };
      const lines = s.goals.slice(0, 5).map((g) => {
        const pct = Math.min(100, Math.round(((g.currentMinutes || 0) / g.targetMinutes) * 100));
        const left = Math.max(0, g.targetMinutes - (g.currentMinutes || 0));
        return `- **${g.title}** (${g.type}) — ${pct}% · ${fmtMins(left)} to go`;
      });
      return { type: 'analysis', intent, text: `Your active goals:\n\n${lines.join('\n')}` };
    }

    case 'exam': {
      if (s.examDays === null) return { type: 'plan', intent, text: 'No exam date is set on your profile, so I can\'t count down or pace a plan to it. Set it (or create an exam goal with a date), then ask again. Meanwhile, ask me to **make a revision plan** and I\'ll spread your weak topics over the next two weeks.' };
      if (s.examDays < 0) return { type: 'plan', intent, text: `Your ${s.user.examName || 'exam'} date was ${Math.abs(s.examDays)} day(s) ago. Update the exam date on your profile and I'll pace a fresh plan to the next one.` };
      if (s.examDays === 0) return { type: 'plan', intent, text: `Your ${s.user.examName || 'exam'} is **today**. Light review of your weakest topics only${s.topWeak ? ` — start with **${s.topWeak.topic}**` : ''} — no new material, and protect your sleep.` };
      const weakLine = s.weaknesses.filter((w) => w.score > 50).slice(0, 3);
      return { type: 'plan', intent, text: `**${s.examDays} day(s)** until your ${s.user.examName || 'exam'}.\n\n- This week so far: ${fmtMins(s.weekMins)} over ${s.studiedDaysWeek} day(s)\n${weakLine.length ? `- Highest-risk topics: ${weakLine.map((w) => `**${w.topic}** (${w.score}/100)`).join(', ')}\n` : '- No critical weak topics detected\n'}- Pace: daily sessions with Pomodoro breaks beat cramming; one full self-test every 3 days shows whether it's working\n\nAsk me to **make a revision plan** and I'll date spaced reviews up to the exam. (Readiness % on the Predictions page is a heuristic from your logged data, not a validated forecast.)` };
    }

    case 'revision_plan': {
      if (!s.weaknesses.length) return { type: 'plan', intent, text: 'I build revision plans from your weak topics, and none are logged yet. Add quiz results on the Weakness page first — then I\'ll schedule spaced reviews (today, +1, +3, +7, +14 days) for the topics that need them most.' };
      const plan = buildRevisionPlan(s.weaknesses, { examDate: s.user.examDate, today: s.now });
      const byDate = {};
      plan.items.forEach((i) => {
        const key = i.scheduledDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
        (byDate[key] = byDate[key] || []).push(`${i.topic} (${i.subject}, ${i.durationMinutes}m)`);
      });
      const lines = Object.entries(byDate).slice(0, 10).map(([d, items]) => `- **${d}:** ${items.join(' · ')}`);
      return { type: 'plan', intent, text: `Here's your ${plan.mode === 'emergency' ? 'emergency ' : ''}revision plan${s.examDays !== null && s.examDays >= 0 ? ` for the ${s.examDays} day(s) before your exam` : ' for the next two weeks'}, weakest topics first, spaced so each topic returns before you'd forget it:\n\n${lines.join('\n')}\n\nLog each session as you do it, and re-test with a quiz result so the ranking stays honest.` };
    }

    case 'subject': {
      const names = [...new Set([...s.sessions.map((x) => x.subject), ...s.weaknesses.map((w) => w.subject), ...s.weaknesses.map((w) => w.topic)])]
        .filter((n) => n && msg.includes(String(n).toLowerCase()))
        .sort((a, b) => b.length - a.length);
      const name = names[0];
      const subjSessions = s.sessions.filter((x) => x.subject === name || x.topic === name);
      const subjWeak = s.weaknesses.filter((w) => w.subject === name || w.topic === name);
      const mins14 = subjSessions.filter((x) => new Date(x.date) >= new Date(s.now - 14 * DAY))
        .reduce((a, x) => a + (x.durationMinutes || 0), 0);
      const last = subjSessions[0];
      return { type: 'analysis', intent, text: `**${name}** in your data:\n\n- Last 14 days: ${fmtMins(mins14)}${last ? ` · last studied ${Math.floor((s.now - new Date(last.date)) / DAY)} day(s) ago` : ' · no sessions logged'}\n${subjWeak.length ? `- Weak topics: ${subjWeak.slice(0, 3).map((w) => `${w.topic} (${w.score}/100)`).join(', ')}` : '- No quiz weaknesses logged for it'}\n\n${subjWeak[0] && subjWeak[0].score > 50 ? `Next move: a focused session on **${subjWeak[0].topic}**, then re-test.` : 'Nothing critical here — keep it in rotation so it stays that way.'}` };
    }

    default:
      return { type: 'general', intent, text: `I answer from your logged study data rather than general questions, so I don't have a good answer for that one.\n\nThings I can do:\n- **"What should I study next?"**\n- **"Make me a revision plan"**\n- **"How am I doing this week?"**\n- **"What are my weak topics?"**${s.goals.length ? `\n\nYou have ${s.goals.length} active goal(s) — "${s.goals[0].title}" is ${Math.min(100, Math.round(((s.goals[0].currentMinutes || 0) / s.goals[0].targetMinutes) * 100))}% done.` : ''}` };
  }
}

module.exports = { buildCoachResponse, detectIntent, summarize, fmtMins };
