const { z } = require("zod");
const Application = require("../models/Application");

// Read these allowed values from the model so the lists stay in sync.
const applicationStatuses = Application.schema.path("status").enumValues;
const jobPlatforms = Application.schema.path("platform").enumValues;

const optionalText = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().optional(),
);

const optionalDate = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.iso.date().optional(),
);

const optionalDateTime = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.iso.datetime({ offset: true }).optional(),
);

const optionalHttpUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .trim()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    }, "Job URLs must use HTTP or HTTPS.")
    .optional(),
);

const optionalTimeZone = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .trim()
    .refine((timeZone) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone });
        return true;
      } catch {
        return false;
      }
    }, "Enter a valid time zone, such as Asia/Kolkata.")
    .optional(),
);

const optionalResumeId = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().regex(/^[a-f\d]{24}$/i, "Choose a valid saved resume.").optional(),
);

const applicationFields = {
  company: z.string().trim().min(1, "Company is required."),
  title: z.string().trim().min(1, "Job title is required."),
  originalUrl: optionalHttpUrl,
  platform: z.enum(jobPlatforms),
  location: optionalText,
  employmentType: optionalText,
  workMode: optionalText,
  salary: optionalText,
  savedDate: optionalDate,
  appliedDate: optionalDate,
  status: z.enum(applicationStatuses),
  notes: optionalText,
  interviewAt: optionalDateTime,
  interviewTimeZone: optionalTimeZone,
  followUpDate: optionalDate,
  resumeId: optionalResumeId,
};

const createApplicationSchema = z
  .strictObject(applicationFields)
  .superRefine((application, context) => {
    if (application.interviewAt && !application.interviewTimeZone) {
      context.addIssue({
        code: "custom",
        path: ["interviewTimeZone"],
        message: "A time zone is required when an interview time is provided.",
      });
    }
  });

const updateApplicationSchema = z
  .strictObject(applicationFields)
  .partial()
  .refine((application) => Object.keys(application).length > 0, {
    message: "Provide at least one field to update.",
  });

const listApplicationsQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(applicationStatuses).optional(),
  platform: z.enum(jobPlatforms).optional(),
  search: z.string().trim().optional(),
  sortBy: z
    .enum([
      "createdAt",
      "updatedAt",
      "company",
      "title",
      "status",
      "savedDate",
      "appliedDate",
    ])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

const extractApplicationUrlSchema = z.strictObject({
  url: z
    .string()
    .trim()
    .url("Enter a valid HTTP or HTTPS URL.")
    .refine((value) => {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    }, "Job URLs must use HTTP or HTTPS."),
});

module.exports = {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
  extractApplicationUrlSchema,
};
