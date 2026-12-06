const express = require("express");
const requireAuth = require("../middlewares/requireAuth");
const resumeUpload = require("../middlewares/resumeUpload");
const {
  listResumes,
  uploadResume,
  downloadResume,
  deleteResume,
} = require("../controllers/resumeController");

const router = express.Router();

router.get("/", requireAuth, listResumes);
router.post("/", requireAuth, resumeUpload, uploadResume);
router.get("/:resumeId/download", requireAuth, downloadResume);
router.delete("/:resumeId", requireAuth, deleteResume);

module.exports = router;
