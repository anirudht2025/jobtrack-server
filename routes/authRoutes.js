const express = require("express");
const {
  getCsrfToken,
  register,
  login,
  googleSignIn,
  getCurrentUser,
  updateProfile,
  logout,
} = require("../controllers/authController");
const authRateLimiter = require("../middlewares/authRateLimiter");
const validateBody = require("../middlewares/validateBody");
const {
  registerSchema,
  loginSchema,
  googleSignInSchema,
  updateProfileSchema,
} = require("../validators/authValidators");

const router = express.Router();

router.get("/csrf", getCsrfToken);
router.get("/me", getCurrentUser);
router.patch("/profile", validateBody(updateProfileSchema), updateProfile);

router.post(
  "/register",
  authRateLimiter,
  validateBody(registerSchema),
  register,
);

router.post("/login", authRateLimiter, validateBody(loginSchema), login);

router.post(
  "/google",
  authRateLimiter,
  validateBody(googleSignInSchema),
  googleSignIn,
);

router.post("/logout", logout);

module.exports = router;
