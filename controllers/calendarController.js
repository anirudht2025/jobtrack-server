const mongoose = require("mongoose");
const Application = require("../models/Application");

const CLOSED_STATUSES = ["Rejected", "Withdrawn"];
const REMINDER_WINDOW_DAYS = 7;

function serializeCalendarEvent(application, type) {
  const isInterview = type === "Interview";

  return {
    id: `${application._id}-${isInterview ? "interview" : "follow-up"}`,
    applicationId: application._id.toString(),
    company: application.company,
    title: application.title,
    status: application.status,
    type,
    date: isInterview ? application.interviewAt : application.followUpDate,
    timeZone: isInterview ? application.interviewTimeZone ?? null : null,
    notes: application.notes ?? "",
  };
}

async function findReminderApplications(ownerId) {
  const now = new Date();
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);

  const windowEnd = new Date(now);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + REMINDER_WINDOW_DAYS + 1);

  return Application.find({
    owner: ownerId,
    status: { $nin: CLOSED_STATUSES },
    $or: [
      { followUpDate: { $lt: windowEnd } },
      { interviewAt: { $gte: now, $lt: windowEnd } },
    ],
  })
    .select("company title status interviewAt interviewTimeZone followUpDate notes")
    .sort({ followUpDate: 1, interviewAt: 1 })
    .limit(50)
    .lean();
}

function serializeReminders(applications) {
  const now = new Date();
  const windowEnd = new Date(now);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + REMINDER_WINDOW_DAYS + 1);
  const reminders = [];

  for (const application of applications) {
    if (
      application.interviewAt &&
      new Date(application.interviewAt) >= now &&
      new Date(application.interviewAt) < windowEnd
    ) {
      reminders.push(serializeCalendarEvent(application, "Interview"));
    }

    if (
      application.followUpDate &&
      new Date(application.followUpDate) < windowEnd
    ) {
      reminders.push(serializeCalendarEvent(application, "Follow-up"));
    }
  }

  return reminders
    .sort((left, right) => new Date(left.date) - new Date(right.date))
    .slice(0, 50);
}

async function getCalendarMonth(req, res) {
  const year = Number(req.query.year);
  const month = Number(req.query.month);

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2100 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return res.status(400).json({ error: "Choose a valid calendar month." });
  }

  try {
    const ownerId = new mongoose.Types.ObjectId(req.session.userId);
    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const nextMonthStart = new Date(Date.UTC(year, month, 1));
    // Include nearby UTC dates so interviews near a local month boundary are not missed.
    const queryStart = new Date(monthStart);
    queryStart.setUTCDate(queryStart.getUTCDate() - 1);
    const queryEnd = new Date(nextMonthStart);
    queryEnd.setUTCDate(queryEnd.getUTCDate() + 1);

    const [applications, reminderApplications] = await Promise.all([
      Application.find({
        owner: ownerId,
        $or: [
          { interviewAt: { $gte: queryStart, $lt: queryEnd } },
          { followUpDate: { $gte: monthStart, $lt: nextMonthStart } },
        ],
      })
        .select("company title status interviewAt interviewTimeZone followUpDate notes")
        .sort({ interviewAt: 1, followUpDate: 1 })
        .lean(),
      findReminderApplications(ownerId),
    ]);

    const events = applications.flatMap((application) => {
      const entries = [];

      if (application.interviewAt) {
        entries.push(serializeCalendarEvent(application, "Interview"));
      }

      if (application.followUpDate) {
        entries.push(serializeCalendarEvent(application, "Follow-up"));
      }

      return entries;
    });

    return res.status(200).json({
      year,
      month,
      events,
      reminders: serializeReminders(reminderApplications),
    });
  } catch (error) {
    console.error("Calendar load failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to load calendar events right now." });
  }
}

async function getReminders(req, res) {
  try {
    const ownerId = new mongoose.Types.ObjectId(req.session.userId);
    const applications = await findReminderApplications(ownerId);

    return res.status(200).json({
      reminders: serializeReminders(applications),
    });
  } catch (error) {
    console.error("Reminder load failed:", error?.name || "UnknownError");
    return res.status(500).json({ error: "Unable to load reminders right now." });
  }
}

module.exports = { getCalendarMonth, getReminders };
