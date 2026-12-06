const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },
    address: { type: String, trim: true, default: "", maxlength: 500 },
    portfolioUrl: { type: String, trim: true, default: "", maxlength: 2048 },
    linkedinUrl: { type: String, trim: true, default: "", maxlength: 2048 },
    githubUrl: { type: String, trim: true, default: "", maxlength: 2048 },
    leetcodeUrl: { type: String, trim: true, default: "", maxlength: 2048 },
    otherProfileUrl: { type: String, trim: true, default: "", maxlength: 2048 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    resumeQuotaVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    strict: true,
  },
);

const User = mongoose.model("User", userSchema);

module.exports = User;
