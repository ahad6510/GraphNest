const mongoose = require('mongoose');

const ViolationSchema = new mongoose.Schema({
  count: { type: Number, required: true },
  reason: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
}, { _id: false });

const AttemptSchema = new mongoose.Schema({
  assessmentCode: { type: String, required: true, uppercase: true },
  candidateEmail: { type: String, required: true },
  selectionEmailSentAt: { type: Date },
selectionEmailMessageId: { type: String },
selectionEmailError: { type: String },
  candidateName: { type: String, required: true },
  startedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date },
  solvedSlugs: [{ type: String }], // Tracks which questions in this test they passed
  proctoringLogs: { type: [ViolationSchema], default: [] },
  warningCount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'SELECTED', 'NOT_SELECTED'],
    default: 'IN_PROGRESS'
  }
}, { timestamps: true });

// One attempt per candidate per interview code
AttemptSchema.index({ assessmentCode: 1, candidateEmail: 1 }, { unique: true });

module.exports = mongoose.model('Attempt', AttemptSchema);