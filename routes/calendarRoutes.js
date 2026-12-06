const express = require("express");
const requireAuth = require("../middlewares/requireAuth");
const { getCalendarMonth, getReminders } = require("../controllers/calendarController");

const router = express.Router();

router.get("/reminders", requireAuth, getReminders);
router.get("/", requireAuth, getCalendarMonth);

module.exports = router;
