const path = require("node:path");
const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const User = require("../models/User");

const MAX_RESUMES_PER_USER = 3;

function serializeResume(resume) {
  return {
    id: resume._id.toString(),
    roleTitle: resume.roleTitle,
    originalName: resume.originalName,
    mimeType: resume.mimeType,
    fileSize: resume.fileSize,
    createdAt: resume.createdAt,
  };
}

function fileSignatureIsValid(file) {
  if (file.mimetype === "application/pdf") {
    return file.buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  return (
    file.mimetype ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" &&
    file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  );
}

async function listResumes(req, res) {
  try {
    const resumes = await Resume.find({ owner: req.session.userId })
      .select("roleTitle originalName mimeType fileSize createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.status(200).json({ resumes: resumes.map(serializeResume) });
  } catch (error) {
    console.error("Resume list failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to load resumes right now." });
  }
}

async function uploadResume(req, res) {
  const roleTitle = req.body.roleTitle?.trim();

  if (!req.file) {
    return res.status(400).json({ error: "Choose a resume file to upload." });
  }

  if (!roleTitle || roleTitle.length > 100) {
    return res.status(400).json({ error: "Enter a role label up to 100 characters." });
  }

  if (!fileSignatureIsValid(req.file)) {
    return res.status(400).json({ error: "The file contents do not match a PDF or DOCX resume." });
  }

  const session = await mongoose.startSession();
  let resume;

  try {
    await session.withTransaction(async () => {
      // Updating the same user record serializes concurrent upload attempts.
      const userUpdate = await User.updateOne(
        { _id: req.session.userId },
        { $inc: { resumeQuotaVersion: 1 } },
        { session },
      );

      if (userUpdate.matchedCount === 0) {
        const error = new Error("Authenticated user no longer exists.");
        error.code = "USER_NOT_FOUND";
        throw error;
      }

      const resumeCount = await Resume.countDocuments({
        owner: req.session.userId,
      }).session(session);

      if (resumeCount >= MAX_RESUMES_PER_USER) {
        const error = new Error("Resume limit reached.");
        error.code = "RESUME_LIMIT";
        throw error;
      }

      [resume] = await Resume.create(
        [
          {
            owner: req.session.userId,
            roleTitle,
            originalName: path.basename(req.file.originalname).slice(0, 255),
            mimeType: req.file.mimetype,
            fileData: req.file.buffer,
            fileSize: req.file.size,
          },
        ],
        { session },
      );
    });

    return res.status(201).json({ resume: serializeResume(resume) });
  } catch (error) {
    if (error?.code === "RESUME_LIMIT") {
      return res.status(409).json({
        error: "You can store up to 3 resumes. Delete one before uploading another.",
      });
    }

    if (error?.code === "USER_NOT_FOUND") {
      return res.status(401).json({ error: "Not signed in." });
    }

    console.error("Resume upload failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to save this resume right now." });
  } finally {
    await session.endSession();
  }
}

async function downloadResume(req, res) {
  if (!mongoose.isValidObjectId(req.params.resumeId)) {
    return res.status(404).json({ error: "Resume not found." });
  }

  try {
    const resume = await Resume.findOne({
      _id: req.params.resumeId,
      owner: req.session.userId,
    }).select("originalName mimeType fileData");

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    const encodedName = encodeURIComponent(resume.originalName).replaceAll("'", "%27");
    res.setHeader("Content-Type", resume.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodedName}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");

    return res.status(200).send(resume.fileData);
  } catch (error) {
    console.error("Resume download failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to download this resume right now." });
  }
}

async function deleteResume(req, res) {
  if (!mongoose.isValidObjectId(req.params.resumeId)) {
    return res.status(404).json({ error: "Resume not found." });
  }

  try {
    const resume = await Resume.findOneAndDelete({
      _id: req.params.resumeId,
      owner: req.session.userId,
    });

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    return res.status(200).json({ message: "Resume deleted." });
  } catch (error) {
    console.error("Resume deletion failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to delete this resume right now." });
  }
}

module.exports = {
  listResumes,
  uploadResume,
  downloadResume,
  deleteResume,
};
