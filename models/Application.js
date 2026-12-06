const mongoose = require("mongoose");

const APPLICATION_STATUSES = [
  "Saved",
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

const JOB_PLATFORMS = [
  "LinkedIn",
  "Naukri",
  "Indeed",
  "Glassdoor",
  "Foundit",
  "Monster",
  "Company Website",
  "Other",
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: APPLICATION_STATUSES,
    },
    changedAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false },
);

const resumeUsedSchema = new mongoose.Schema(
  {
    resumeId: { type: String, required: true },
    roleTitle: { type: String, required: true },
    originalName: { type: String, required: true },
  },
  { _id: false },
);

const applicationSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    originalUrl: {
      type: String,
      trim: true,
    },
    platform: {
      type: String,
      required: true,
      enum: JOB_PLATFORMS,
    },
    location: {
      type: String,
      trim: true,
    },
    employmentType: {
      type: String,
      trim: true,
    },
    workMode: {
      type: String,
      trim: true,
    },
    salary: {
      type: String,
      trim: true,
    },
    savedDate: Date,
    appliedDate: Date,
    status: {
      type: String,
      required: true,
      enum: APPLICATION_STATUSES,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    resumeUsed: {
      type: resumeUsedSchema,
      default: undefined,
    },
    notes: {
      type: String,
      trim: true,
    },
    interviewAt: Date,
    interviewTimeZone: {
      type: String,
      trim: true,
    },
    followUpDate: Date,
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

const Application = mongoose.model("Application", applicationSchema);

module.exports = Application;
