# GraphNest 🚀

**Live Demo:** [https://graph-nest-lime.vercel.app](https://graph-nest-lime.vercel.app)

GraphNest is a full-stack technical assessment and live coding platform built to simulate real-world online coding assessments (OAs). It supports code-gated multi-question assessments, server-synced timers, automated proctoring, multi-language code execution against hidden test cases, and automated email notifications for shortlisted candidates.

## ✨ Features

- **Code-Gated Multi-Assessment System:** Unlock curated assessments using unique interview codes (e.g., `GN-2026`, `BAGU-2026`), each configurable with its own problem set, duration, and qualifying threshold.
- **Multi-Language Code Execution:** Write, test, and submit solutions in **C++ (GCC)**, **Python 3**, and **JavaScript (Node.js)** powered by the JDoodle Compiler API.
- **Custom Online Judge:** Evaluates submissions against hidden test suites across 8 algorithmic problems (*Two Sum, 3Sum, Merge Intervals, Pascal's Triangle II, Spiral Matrix II, Rearrange Array Elements by Sign, House Robber, Target Sum*) with instant pass/fail diagnostics.
- **Automated Proctoring (`ProctorAgent`):** Monitors candidate sessions in real time, persists violation logs to MongoDB, and automatically terminates and submits the assessment after 7 warnings.
- **Server-Synced Countdown Timer & Auto-Resume:** Tracks remaining time on the backend so page reloads cannot reset the clock, while automatically preserving code drafts per assessment, problem, and language in `localStorage`.
- **Automated Selection Verdict & Email Agent:** Evaluates solved counts against the assessment's passing threshold upon completion, displays a **SELECTED / NOT SELECTED** verdict, and automatically sends a congratulatory email to qualified candidates via the **Brevo Transactional Email API**.
- **Google OAuth Authentication:** Secure, session-persistent candidate login using `@react-oauth/google` and JWT decoding.
- **Monaco Editor Integration:** VS Code-style in-browser editor with syntax highlighting, language switching, and a sliding problem navigation sidebar.

## 🛠️ Tech Stack

- **Frontend:** Next.js, React, Monaco Editor, `@react-oauth/google`
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas, Mongoose
- **Execution Engine:** JDoodle Compiler API
- **Email Service:** Brevo Transactional Email API
- **Deployment:** Vercel (Frontend), Render (Backend)

## 🚀 Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/ahad6510/GraphNest.git](https://github.com/ahad6510/GraphNest.git)
cd GraphNest
```

### 2. Setup the Backend
```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JDOODLE_CLIENT_ID=your_jdoodle_client_id
JDOODLE_CLIENT_SECRET=your_jdoodle_client_secret
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_sender_email
BREVO_SENDER_NAME=GraphNest Hiring
```

Seed the database with the default questions and assessment codes (`GN-2026` and `BAGU-2026`):
```bash
node seed.js
```

Start the backend server:
```bash
npm run dev
```

### 3. Setup the Frontend
Open a new terminal in the `frontend` directory:
```bash
cd frontend
npm install
```

Create a `.env.local` file in the `frontend` directory:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```
*(Ensure your Google OAuth Client ID is configured in `frontend/src/app/page.js` for local authentication.)*

Start the frontend development server:
```bash
npm run dev
```

## 👨‍💻 Author

**Abdul Ahad Khan** — [GitHub](https://github.com/ahad6510)