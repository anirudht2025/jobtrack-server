const express = require("express");
const requireAuth = require("../middlewares/requireAuth");
const validateBody = require("../middlewares/validateBody");
const validateQuery = require("../middlewares/validateQuery");
const {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
  extractApplicationUrlSchema,
} = require("../validators/applicationValidators");
const {
  createApplication,
  listApplications,
  updateApplication,
  getApplication,
  deleteApplication,
  extractApplicationFromUrl,
} = require("../controllers/applicationController");

const router = express.Router();

router.get(
  "/",
  requireAuth,
  validateQuery(listApplicationsQuerySchema),
  listApplications,
);

router.post(
  "/extract",
  requireAuth,
  validateBody(extractApplicationUrlSchema),
  extractApplicationFromUrl,
);

router.get("/:applicationId", requireAuth, getApplication);

router.post(
  "/",
  requireAuth,
  validateBody(createApplicationSchema),
  createApplication,
);

router.patch(
  "/:applicationId",
  requireAuth,
  validateBody(updateApplicationSchema),
  updateApplication,
);

router.delete("/:applicationId", requireAuth, deleteApplication);

module.exports = router;
