const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mongoose = require('mongoose');
require('dotenv').config();

// Import the Question schema
const Question = require('./models/Question');
const Assessment = require('./models/Assessment');
const Attempt = require('./models/Attempt');
const { runSelectionEmailAgent } = require('./services/selectionAgent');

const app = express();
app.use(cors());
app.use(express.json());

// --- MONGODB CONNECTION ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB.'))
  .catch((err) => console.error('MongoDB connection error:', err.message));

// --- REMOTE CODE EXECUTION ROUTE (JDOODLE) ---
const JDOODLE_LANGUAGES = {
  cpp: { language: 'cpp17', versionIndex: '0' },
  python: { language: 'python3', versionIndex: '4' },
  javascript: { language: 'nodejs', versionIndex: '4' }
};

app.post('/api/run', async (req, res) => {
  const { code, language, stdin } = req.body;

  if (!code || !language) {
    return res.status(400).json({ error: 'Missing code or language specification.' });
  }

  const langConfig = JDOODLE_LANGUAGES[language];

  try {
    const response = await axios.post('https://api.jdoodle.com/v1/execute', {
      clientId: process.env.JDOODLE_CLIENT_ID,
      clientSecret: process.env.JDOODLE_CLIENT_SECRET,
      script: code,
      stdin: stdin || "",
      language: langConfig.language,
      versionIndex: langConfig.versionIndex
    });

    const result = response.data;
    const isError = !result.memory;

    return res.status(200).json({
      status: isError ? "Execution Error" : "Accepted",
      time: result.cpuTime ? `${result.cpuTime}s` : "N/A",
      memory: result.memory ? `${result.memory} KB` : "N/A",
      stdout: result.output,
      error: isError ? result.output : ""
    });
  } catch (error) {
    console.error('JDoodle API Error:', error.message);
    let errorMessage = 'Remote Code Execution Engine failed.';

    if (error.response && error.response.data) {
      errorMessage = `JDoodle Error: ${error.response.data.error || 'Check backend terminal.'}`;
    }

    return res.status(500).json({ error: errorMessage });
  }
});

// --- NEW: FETCH ALL QUESTIONS (FOR SIDEBAR) ---
app.get('/api/questions', async (req, res) => {
  try {
    const questions = await Question.find({}, 'id title slug difficulty').sort({ id: 1 });
    res.json(questions);
  } catch (error) {
    console.error('Database Fetch Error:', error);
    res.status(500).json({ error: 'Server error fetching question list' });
  }
});

// --- FETCH QUESTION BY SLUG ROUTE (FOR WORKSPACE) ---
app.get('/api/questions/:slug', async (req, res) => {
  try {
    const question = await Question.findOne({ slug: req.params.slug });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    const safeData = {
      title: question.title,
      difficulty: question.difficulty,
      description: question.description,
      examples: question.examples,
      constraints: question.constraints,
      templates: question.templates
    };

    res.json(safeData);
  } catch (error) {
    console.error('Database Fetch Error:', error);
    res.status(500).json({ error: 'Server error fetching question data' });
  }
});

// --- 1. CREATE AN INTERVIEW (Generates Unique Code) ---
app.post('/api/assessments/create', async (req, res) => {
  try {
    const { title, createdByEmail, questionSlugs, durationMinutes, passingCount } = req.body;
    if (!title || !questionSlugs || questionSlugs.length === 0) {
      return res.status(400).json({ error: 'Title and at least one question are required.' });
    }

    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `GN-${randomPart}`;

    const assessment = await Assessment.create({
      code,
      title,
      createdByEmail,
      questionSlugs,
      durationMinutes: durationMinutes || 45,
      passingCount: passingCount || questionSlugs.length
    });

    res.status(201).json(assessment);
  } catch (error) {
    console.error('Create Assessment Error:', error);
    res.status(500).json({ error: 'Failed to create interview.' });
  }
});

// --- 2. JOIN AN INTERVIEW BY CODE ---
app.post('/api/assessments/join', async (req, res) => {
  try {
    const { code, candidateEmail, candidateName } = req.body;
    const cleanCode = code.trim().toUpperCase();

    const assessment = await Assessment.findOne({ code: cleanCode, isActive: true });
    if (!assessment) {
      return res.status(404).json({ error: 'Invalid or expired interview code.' });
    }

    const questions = await Question.find(
      { slug: { $in: assessment.questionSlugs } },
      'id title slug difficulty'
    ).sort({ id: 1 });

    let attempt = await Attempt.findOne({ assessmentCode: cleanCode, candidateEmail });
    if (!attempt) {
      attempt = await Attempt.create({
        assessmentCode: cleanCode,
        candidateEmail,
        candidateName: candidateName || candidateEmail
      });
    }

    const elapsedSeconds = Math.floor((Date.now() - new Date(attempt.startedAt).getTime()) / 1000);
    const remainingSeconds = Math.max(0, assessment.durationMinutes * 60 - elapsedSeconds);

    res.json({ assessment, questions, attempt, remainingSeconds });
  } catch (error) {
    console.error('Join Assessment Error:', error);
    res.status(500).json({ error: 'Failed to join interview.' });
  }
});

// --- 3. MARK A QUESTION SOLVED IN AN INTERVIEW ---
app.post('/api/assessments/mark-solved', async (req, res) => {
  try {
    const { code, candidateEmail, slug } = req.body;
    const attempt = await Attempt.findOneAndUpdate(
      { assessmentCode: code.toUpperCase(), candidateEmail, status: 'IN_PROGRESS' },
      { $addToSet: { solvedSlugs: slug } },
      { new: true }
    );
    if (!attempt) return res.status(404).json({ error: 'Active attempt not found.' });
    res.json(attempt);
  } catch (error) {
    res.status(500).json({ error: 'Failed to record submission.' });
  }
});

// --- 4. FINISH INTERVIEW & GET SELECTION VERDICT ---
app.post('/api/assessments/finish', async (req, res) => {
  try {
    const { code, candidateEmail } = req.body;
    const cleanCode = code.trim().toUpperCase();

    const assessment = await Assessment.findOne({ code: cleanCode });
    const attempt = await Attempt.findOne({ assessmentCode: cleanCode, candidateEmail });

    if (!assessment || !attempt) {
      return res.status(404).json({ error: 'Interview or attempt not found.' });
    }

    if (attempt.status === 'IN_PROGRESS') {
      const isSelected = attempt.solvedSlugs.length >= assessment.passingCount;
      attempt.status = isSelected ? 'SELECTED' : 'NOT_SELECTED';
      attempt.submittedAt = new Date();
      await attempt.save();
    }

    let selectionEmailSent = Boolean(attempt.selectionEmailSentAt);

    if (attempt.status === 'SELECTED' && !attempt.selectionEmailSentAt) {
      try {
        const { messageId } = await runSelectionEmailAgent({ attempt, assessment });
        attempt.selectionEmailSentAt = new Date();
        attempt.selectionEmailMessageId = messageId;
        attempt.selectionEmailError = undefined;
        await attempt.save();
        selectionEmailSent = true;
      } catch (mailErr) {
        console.error('Selection email agent failed:', mailErr);
        attempt.selectionEmailError = mailErr.message;
        await attempt.save();
      }
    }

    res.json({
      status: attempt.status,
      solvedCount: attempt.solvedSlugs.length,
      totalQuestions: assessment.questionSlugs.length,
      passingCount: assessment.passingCount,
      selectionEmailSent
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to finish interview.' });
  }
});

// --- 5. INTERVIEWER DASHBOARD: VIEW CANDIDATE RESULTS ---
app.get('/api/assessments/:code/results', async (req, res) => {
  try {
    const attempts = await Attempt.find({ assessmentCode: req.params.code.toUpperCase() })
      .sort({ createdAt: -1 });
    res.json(attempts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch results.' });
  }
});

app.post('/api/assessments/log-violation', async (req, res) => {
  try {
    const { code, candidateEmail, count, reason, timestamp } = req.body;
    if (!code || !candidateEmail || !reason) {
      return res.status(400).json({ error: 'code, candidateEmail, and reason are required' });
    }

    const normalizedCode = code.trim().toUpperCase();
    const entry = {
      count: Number(count) || 1,
      reason: String(reason),
      timestamp: timestamp ? new Date(timestamp) : new Date()
    };

    const attempt = await Attempt.findOneAndUpdate(
      {
        candidateEmail,
        $or: [{ assessmentCode: normalizedCode }, { code: normalizedCode }]
      },
      {
        $push: { proctoringLogs: entry },
        $max: { warningCount: entry.count }
      },
      { new: true }
    );

    if (!attempt) {
      return res.status(404).json({ error: 'Attempt not found' });
    }

    res.json({
      warningCount: attempt.warningCount,
      proctoringLogs: attempt.proctoringLogs
    });
  } catch (err) {
    console.error('Failed to log violation:', err);
    res.status(500).json({ error: 'Failed to log proctoring violation' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Execution server running (using JDoodle API) on port ${PORT}`));