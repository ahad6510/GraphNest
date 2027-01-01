const mongoose = require('mongoose');

const AssessmentSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // e.g., "GN-4829"
  title: { type: String, required: true }, // e.g., "SDE Intern - Round 1"
  createdByEmail: { type: String, required: true },
  questionSlugs: [{ type: String, required: true }], // e.g., ['two-sum', 'merge-intervals']
  durationMinutes: { type: Number, default: 45 },
  passingCount: { type: Number, default: 1 }, // Min questions to solve to be SELECTED
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Assessment', AssessmentSchema);