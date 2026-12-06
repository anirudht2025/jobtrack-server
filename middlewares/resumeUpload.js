const path = require("node:path");
const multer = require("multer");

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedTypes = new Map([
  [".pdf", "application/pdf"],
  [
    ".docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedMimeType = allowedTypes.get(extension);

    if (!expectedMimeType || file.mimetype !== expectedMimeType) {
      callback(new Error("Upload a PDF or DOCX resume."));
      return;
    }

    callback(null, true);
  },
});

function resumeUpload(req, res, next) {
  upload.single("resume")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Resume files must be 5 MB or smaller."
        : error.message || "Unable to receive this resume file.";

    return res.status(400).json({ error: message });
  });
}

module.exports = resumeUpload;
