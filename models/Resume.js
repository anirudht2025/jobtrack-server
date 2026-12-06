const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    roleTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    originalName: {
      type: String,
      required: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    },
    fileData: {
      type: Buffer,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
      max: 5 * 1024 * 1024,
    },
  },
  { timestamps: true },
);

resumeSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model("Resume", resumeSchema);
