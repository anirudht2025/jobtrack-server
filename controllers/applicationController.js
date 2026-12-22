const Application = require("../models/Application");
const Resume = require("../models/Resume");
const { extractJobFromUrl } = require("../services/jobExtractorService");

function serializeApplication(application) {
  return {
    id: application._id.toString(),
    company: application.company,
    title: application.title,
    originalUrl: application.originalUrl ?? null,
    platform: application.platform,
    location: application.location ?? null,
    employmentType: application.employmentType ?? null,
    workMode: application.workMode ?? null,
    salary: application.salary ?? null,
    savedDate: application.savedDate ?? null,
    appliedDate: application.appliedDate ?? null,
    status: application.status,
    statusHistory: (application.statusHistory ?? []).map((entry) => ({
      status: entry.status,
      changedAt: entry.changedAt,
    })),
    resumeUsed: application.resumeUsed
      ? {
          resumeId: application.resumeUsed.resumeId,
          roleTitle: application.resumeUsed.roleTitle,
          originalName: application.resumeUsed.originalName,
        }
      : null,
    notes: application.notes ?? null,
    interviewAt: application.interviewAt ?? null,
    interviewTimeZone: application.interviewTimeZone ?? null,
    followUpDate: application.followUpDate ?? null,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
  };
}

async function getApplication(req, res) {
  try {
    const application = await Application.findOne({
      _id: req.params.applicationId,
      owner: req.session.userId,
    });

    if (!application) {
      return res.status(404).json({
        error: "Application not found.",
      });
    }

    return res.status(200).json({
      application: serializeApplication(application),
    });
  } catch (error) {
    // An invalid MongoDB ID gets the same response as a missing record.
    if (error?.name === "CastError") {
      return res.status(404).json({
        error: "Application not found.",
      });
    }

    console.error("Application lookup failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to load this application right now.",
    });
  }
}

async function createApplication(req, res) {
  try {
    const { resumeId, ...applicationData } = req.body;
    let resumeUsed;

    if (resumeId) {
      const resume = await Resume.findOne({
        _id: resumeId,
        owner: req.session.userId,
      }).select("roleTitle originalName");

      if (!resume) {
        return res.status(404).json({ error: "Selected resume not found." });
      }

      resumeUsed = {
        resumeId: resume._id.toString(),
        roleTitle: resume.roleTitle,
        originalName: resume.originalName,
      };
    }

    const application = await Application.create({
      ...applicationData,
      owner: req.session.userId,
      ...(resumeUsed ? { resumeUsed } : {}),
      statusHistory: [{ status: req.body.status, changedAt: new Date() }],
    });

    return res.status(201).json({
      application: serializeApplication(application),
    });
  } catch (error) {
    if (
      ["ValidationError", "CastError", "StrictModeError"].includes(error?.name)
    ) {
      return res.status(400).json({
        error: "Application data is invalid.",
      });
    }

    console.error(
      "Application creation failed:",
      error?.name || "UnknownError",
    );

    return res.status(500).json({
      error: "Unable to save this application right now.",
    });
  }
}

async function listApplications(req, res) {
  try {
    const { page, limit, status, platform, search, sortBy, sortOrder } =
      req.validatedQuery;

    const filter = {
      owner: req.session.userId,
    };

    if (status) {
      filter.status = status;
    }

    if (platform) {
      filter.platform = platform;
    }

    if (search) {
      // Escape special characters so search input is treated as plain text.
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchPattern = new RegExp(escapedSearch, "i");

      filter.$or = [
        { company: searchPattern },
        { title: searchPattern },
        { location: searchPattern },
      ];
    }

    const direction = sortOrder === "asc" ? 1 : -1;
    const sort = {
      [sortBy]: direction,
      _id: direction,
    };
    const skip = (page - 1) * limit;

    const [applications, total] = await Promise.all([
      Application.find(filter).sort(sort).skip(skip).limit(limit),
      Application.countDocuments(filter),
    ]);

    return res.status(200).json({
      applications: applications.map(serializeApplication),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Application list failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to load applications right now.",
    });
  }
}

async function updateApplication(req, res) {
  try {
    const application = await Application.findOne({
      _id: req.params.applicationId,
      owner: req.session.userId,
    });

    // Use the same response if it is missing or belongs to another user.
    if (!application) {
      return res.status(404).json({
        error: "Application not found.",
      });
    }

    const interviewAt = Object.hasOwn(req.body, "interviewAt")
      ? req.body.interviewAt
      : application.interviewAt;

    const interviewTimeZone = Object.hasOwn(req.body, "interviewTimeZone")
      ? req.body.interviewTimeZone
      : application.interviewTimeZone;

    if (interviewAt && !interviewTimeZone) {
      return res.status(400).json({
        error: "A time zone is required when an interview time is provided.",
      });
    }

    const previousStatus = application.status;

    if (Object.hasOwn(req.body, "resumeId")) {
      const { resumeId } = req.body;

      if (!resumeId) {
        application.resumeUsed = undefined;
      } else if (resumeId !== application.resumeUsed?.resumeId) {
        const resume = await Resume.findOne({
          _id: resumeId,
          owner: req.session.userId,
        }).select("roleTitle originalName");

        if (!resume) {
          return res.status(404).json({ error: "Selected resume not found." });
        }

        application.resumeUsed = {
          resumeId: resume._id.toString(),
          roleTitle: resume.roleTitle,
          originalName: resume.originalName,
        };
      }
    }

    for (const [field, value] of Object.entries(req.body)) {
      if (field === "resumeId") continue;
      application.set(field, value);
    }

    if (application.status !== previousStatus) {
      application.statusHistory.push({
        status: application.status,
        changedAt: new Date(),
      });
    }

    await application.save();

    return res.status(200).json({
      application: serializeApplication(application),
    });
  } catch (error) {
    if (
      ["ValidationError", "CastError", "StrictModeError"].includes(error?.name)
    ) {
      return res.status(400).json({
        error: "Application data is invalid.",
      });
    }

    console.error("Application update failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to update this application right now.",
    });
  }
}

async function deleteApplication(req, res) {
  try {
    const application = await Application.findOneAndDelete({
      _id: req.params.applicationId,
      owner: req.session.userId,
    });

    if (!application) {
      return res.status(404).json({
        error: "Application not found.",
      });
    }

    return res.status(200).json({
      message: "Application deleted.",
    });
  } catch (error) {
    // An invalid MongoDB ID gets the same response as a missing record.
    if (error?.name === "CastError") {
      return res.status(404).json({
        error: "Application not found.",
      });
    }

    console.error("Application deletion failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to delete this application right now.",
    });
  }
}

async function extractApplicationFromUrl(req, res) {
  try {
    const result = await extractJobFromUrl(req.body.url);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({
      error: error?.message || "Unable to inspect this URL.",
    });
  }
}

module.exports = {
  createApplication,
  listApplications,
  updateApplication,
  getApplication,
  deleteApplication,
  extractApplicationFromUrl,
};
