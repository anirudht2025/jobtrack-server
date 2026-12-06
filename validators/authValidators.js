const { z } = require("zod");

const MAX_PASSWORD_LENGTH = 128;

const registerSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(
      MAX_PASSWORD_LENGTH,
      `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`,
    ),
});

const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(
      MAX_PASSWORD_LENGTH,
      `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`,
    ),
});

const googleSignInSchema = z.strictObject({
  credential: z.string().trim().min(1).max(8192),
});

const profileUrl = z
  .string()
  .trim()
  .max(2048, "Link must be 2048 characters or fewer.")
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter a valid HTTP or HTTPS link.");

const updateProfileSchema = z.strictObject({
  name: z.string().trim().max(80, "Name must be 80 characters or fewer."),
  address: z.string().trim().max(500, "Address must be 500 characters or fewer."),
  portfolioUrl: profileUrl,
  linkedinUrl: profileUrl,
  githubUrl: profileUrl,
  leetcodeUrl: profileUrl,
  otherProfileUrl: profileUrl,
});

module.exports = {
  registerSchema,
  loginSchema,
  googleSignInSchema,
  updateProfileSchema,
};
