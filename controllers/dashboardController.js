const mongoose = require("mongoose");
const Application = require("../models/Application");

const applicationStatuses = Application.schema.path("status").enumValues;
const submittedStages = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];
const responseStages = ["Screening", "Interview", "Offer", "Rejected"];
const interviewStages = ["Interview", "Offer"];

async function getDashboardSummary(req, res) {
  try {
    const ownerId = new mongoose.Types.ObjectId(req.session.userId);

    // Use complete UTC calendar days for a consistent 30-day range.
    const endDate = new Date();
    endDate.setUTCHours(0, 0, 0, 0);
    endDate.setUTCDate(endDate.getUTCDate() + 1);

    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - 30);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const now = new Date();

    const [
      groupedCounts,
      recentApplications,
      groupedActivity,
      funnelCounts,
      platformBreakdown,
      resumeBreakdown,
      upcomingInterviews,
      upcomingFollowUps,
    ] =
      await Promise.all([
        Application.aggregate([
          {
            $match: {
              owner: ownerId,
            },
          },
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
        ]),
        Application.find({ owner: ownerId })
          .select("company title status platform interviewAt interviewTimeZone followUpDate createdAt")
          .sort({ createdAt: -1, _id: -1 })
          .limit(5)
          .lean(),
        Application.aggregate([
          {
            $match: {
              owner: ownerId,
              createdAt: {
                $gte: startDate,
                $lt: endDate,
              },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: "$createdAt",
                  timezone: "UTC",
                },
              },
              count: { $sum: 1 },
            },
          },
        ]),
        Application.aggregate([
          { $match: { owner: ownerId } },
          {
            $project: {
              statusesSeen: {
                $setUnion: [
                  {
                    $map: {
                      input: { $ifNull: ["$statusHistory", []] },
                      as: "entry",
                      in: "$$entry.status",
                    },
                  },
                  ["$status"],
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              submittedCount: {
                $sum: {
                  $cond: [
                    {
                      $gt: [
                        { $size: { $setIntersection: ["$statusesSeen", submittedStages] } },
                        0,
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              responseCount: {
                $sum: {
                  $cond: [
                    {
                      $gt: [
                        { $size: { $setIntersection: ["$statusesSeen", responseStages] } },
                        0,
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              interviewCount: {
                $sum: {
                  $cond: [
                    {
                      $gt: [
                        { $size: { $setIntersection: ["$statusesSeen", interviewStages] } },
                        0,
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              offerCount: {
                $sum: {
                  $cond: [{ $in: ["Offer", "$statusesSeen"] }, 1, 0],
                },
              },
            },
          },
        ]),
        Application.aggregate([
          { $match: { owner: ownerId } },
          {
            $project: {
              platform: 1,
              statusesSeen: {
                $setUnion: [
                  {
                    $map: {
                      input: { $ifNull: ["$statusHistory", []] },
                      as: "entry",
                      in: "$$entry.status",
                    },
                  },
                  ["$status"],
                ],
              },
            },
          },
          {
            $group: {
              _id: "$platform",
              total: { $sum: 1 },
              submittedCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", submittedStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              responseCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", responseStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              interviewCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", interviewStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              offerCount: {
                $sum: {
                  $cond: [{ $in: ["Offer", "$statusesSeen"] }, 1, 0],
                },
              },
            },
          },
          { $sort: { submittedCount: -1, total: -1, _id: 1 } },
        ]),
        Application.aggregate([
          {
            $match: {
              owner: ownerId,
              "resumeUsed.roleTitle": { $exists: true, $nin: [null, ""] },
            },
          },
          {
            $project: {
              roleTitle: "$resumeUsed.roleTitle",
              statusesSeen: {
                $setUnion: [
                  {
                    $map: {
                      input: { $ifNull: ["$statusHistory", []] },
                      as: "entry",
                      in: "$$entry.status",
                    },
                  },
                  ["$status"],
                ],
              },
            },
          },
          {
            $group: {
              _id: "$roleTitle",
              total: { $sum: 1 },
              submittedCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", submittedStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              responseCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", responseStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              interviewCount: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $setIntersection: ["$statusesSeen", interviewStages] } }, 0] },
                    1,
                    0,
                  ],
                },
              },
              offerCount: {
                $sum: {
                  $cond: [{ $in: ["Offer", "$statusesSeen"] }, 1, 0],
                },
              },
            },
          },
          { $sort: { submittedCount: -1, total: -1, _id: 1 } },
        ]),
        Application.find({
          owner: ownerId,
          interviewAt: { $gte: now },
        })
          .select("company title interviewAt interviewTimeZone")
          .sort({ interviewAt: 1, _id: 1 })
          .limit(5)
          .lean(),
        Application.find({
          owner: ownerId,
          followUpDate: { $gte: today },
        })
          .select("company title followUpDate")
          .sort({ followUpDate: 1, _id: 1 })
          .limit(5)
          .lean(),
      ]);

    const countsByStatus = Object.fromEntries(
      applicationStatuses.map((status) => [status, 0]),
    );

    for (const item of groupedCounts) {
      countsByStatus[item._id] = item.count;
    }

    const statusDistribution = applicationStatuses.map((status) => ({
      status,
      count: countsByStatus[status],
    }));

    const totalApplications = statusDistribution.reduce(
      (total, item) => total + item.count,
      0,
    );

    const activityCountsByDate = Object.fromEntries(
      Array.from({ length: 30 }, (_, index) => {
        const date = new Date(startDate);
        date.setUTCDate(date.getUTCDate() + index);
        return [date.toISOString().slice(0, 10), 0];
      }),
    );

    for (const item of groupedActivity) {
      activityCountsByDate[item._id] = item.count;
    }

    const activityTrend = Object.entries(activityCountsByDate).map(
      ([date, count]) => ({ date, count }),
    );

    return res.status(200).json({
      totalApplications,
      statusDistribution,
      insights: funnelCounts[0]
        ? {
            submittedCount: funnelCounts[0].submittedCount,
            responseCount: funnelCounts[0].responseCount,
            interviewCount: funnelCounts[0].interviewCount,
            offerCount: funnelCounts[0].offerCount,
          }
        : {
            submittedCount: 0,
            responseCount: 0,
            interviewCount: 0,
            offerCount: 0,
          },
      platformBreakdown: platformBreakdown.map((item) => ({
        platform: item._id,
        total: item.total,
        submittedCount: item.submittedCount,
        responseCount: item.responseCount,
        interviewCount: item.interviewCount,
        offerCount: item.offerCount,
      })),
      resumeBreakdown: resumeBreakdown.map((item) => ({
        roleTitle: item._id,
        total: item.total,
        submittedCount: item.submittedCount,
        responseCount: item.responseCount,
        interviewCount: item.interviewCount,
        offerCount: item.offerCount,
      })),
      recentApplications: recentApplications.map((application) => ({
        id: application._id.toString(),
        company: application.company,
        title: application.title,
        status: application.status,
        platform: application.platform,
        interviewAt: application.interviewAt ?? null,
        interviewTimeZone: application.interviewTimeZone ?? null,
        followUpDate: application.followUpDate ?? null,
        createdAt: application.createdAt,
      })),
      upcomingItems: [
        ...upcomingInterviews.map((application) => ({
          id: `${application._id}-interview`,
          applicationId: application._id.toString(),
          company: application.company,
          title: application.title,
          type: "Interview",
          date: application.interviewAt,
          timeZone: application.interviewTimeZone,
        })),
        ...upcomingFollowUps.map((application) => ({
          id: `${application._id}-follow-up`,
          applicationId: application._id.toString(),
          company: application.company,
          title: application.title,
          type: "Follow-up",
          date: application.followUpDate,
          timeZone: null,
        })),
      ]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 8),
      activityTimeZone: "UTC",
      activityTrend,
    });
  } catch (error) {
    console.error("Dashboard summary failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to load dashboard data right now.",
    });
  }
}

module.exports = {
  getDashboardSummary,
};
