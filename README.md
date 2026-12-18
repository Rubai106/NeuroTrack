<div align="center">

# NeuroTrack — AI Study Optimization System

**Track study sessions, detect weak topics, and get coached toward exam readiness.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-neuro--track.vercel.app-000000?style=for-the-badge&logo=vercel)](https://neuro-track.vercel.app)
[![API](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge&logo=render)](https://neurotrack-api.onrender.com/api/health)
![React](https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Node](https://img.shields.io/badge/Node_18+-339933?style=for-the-badge&logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

**Live app:** https://neuro-track.vercel.app · **API health:** https://neurotrack-api.onrender.com/api/health

Demo account (seeded sample data): `demo@neurotrack.app` / `demo123`

</div>

> **Honest status:** NeuroTrack is a working full-stack MERN application. The "AI coach" is an intent-routing, rule-based assistant over your own study data — not a large language model — and readiness scores are heuristic estimates from logged sessions and quizzes, not validated predictions. The free Render API sleeps when idle, so the first request after a pause can take ~30–60 seconds. Demo data is seeded sample data, not real user activity.

---


## ✨ Key Features

- **Study Session Tracker:** Log sessions with details on subject, duration, and focus quality, featuring an integrated Pomodoro timer and distraction-free Focus Flow mode.
- **Smart Analytics:** Gain insights from a 14-day chart, GitHub-style activity heatmaps, and best study time detection. The system auto-detects burnout and focus drop-offs.
- **Study Coach & Weakness Analyzer:** A rule-based (not LLM) intent-routing chat assistant that answers from your own logged data: what to study next, weak topics ranked from quiz results, weekly progress, goals, streak, exam countdown, motivation, and a dated spaced-repetition **revision plan** built from your weakest topics. With no data logged it says so instead of inventing stats.
- **Adaptive Goal System:** Manage daily, weekly, and exam goals with heuristic readiness scores based on your logged performance.
- **Daily Briefs, Insights & Review Queue:** A morning brief and rule-based insights (neglect, overconfidence, momentum shifts) generated from your sessions; marking a review-queue topic done persists it server-side and awards XP once per day.
- **Notes with Markdown:** Notes render Markdown (headings, lists, code, quotes) and can be edited after creation.
- **Command Palette:** Navigate instantly with a `Cmd/Ctrl+K` fuzzy-search interface.

---

## 🏗 Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, React Router 6
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Security:** JWT Authentication, bcryptjs, helmet, rate-limiting

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB running locally

### 1. Installation

```bash
git clone https://github.com/Rubai106/NeuroTrack.git
cd NeuroTrack
npm run install:all
```

### 2. Environment Configuration

Copy the example environment file and configure the necessary variables:
```bash
cp server/.env.example server/.env
```

### 3. Seed Demo Data

Load a realistic demo account containing 60 days of sessions, goals, notes, and weakness entries:
```bash
npm run seed
```

**Demo Account Credentials:**
- **Email:** `demo@neurotrack.app`
- **Password:** `demo123`

### 4. Run Locally

Start both the frontend and backend development servers concurrently:
```bash
npm run dev
```
- **Frontend App:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:5000](http://localhost:5000)

### Tests

Unit tests cover the coach's intent routing and answers, the revision
planner, streak/XP rules, and the readiness/cognitive-load engines.
They use Node's built-in test runner and need no database:

```bash
npm test
```


