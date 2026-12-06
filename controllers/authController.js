const User = require("../models/User");
const { hashPassword, verifyPassword } = require("../services/passwordService");
const { generateToken } = require("../middlewares/csrfProtection");
const { OAuth2Client } = require("google-auth-library");

const googleAuthClient = new OAuth2Client();

// This fake hash helps keep login checks for unknown emails similar in duration.
const dummyPasswordHashPromise = hashPassword("jobtrack-dummy-password");

function getCsrfToken(req, res) {
  const csrfToken = generateToken(req);

  res.status(200).json({ csrfToken });
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function register(req, res) {
  const genericMessage =
    "If you’re new to JobTrack, your account is ready. Please sign in. If you already have an account, please sign in as usual.";

  try {
    const passwordHash = await hashPassword(req.body.password);

    await User.create({
      email: req.body.email,
      passwordHash,
    });

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    // A duplicate email gets the same response as a successful registration.
    if (error?.code === 11000) {
      return res.status(200).json({ message: genericMessage });
    }

    console.error("Registration failed:", error?.name || "UnknownError");

    return res.status(500).json({
      message:
        "Unable to complete registration right now. Please try again later.",
    });
  }
}

async function login(req, res) {
  try {
    const user = await User.findOne({ email: req.body.email }).select(
      "+passwordHash",
    );

    const passwordHashToCheck = user?.passwordHash
      ? user.passwordHash
      : await dummyPasswordHashPromise;

    const passwordIsValid = await verifyPassword(
      passwordHashToCheck,
      req.body.password,
    );

    if (!user || !user.passwordHash || !passwordIsValid) {
      return res.status(401).json({
        error: "Invalid email or password.",
      });
    }

    // Start a fresh session after login to help prevent session-fixation attacks.
    await regenerateSession(req);

    req.session.userId = user._id.toString();

    // The session changed, so make a new CSRF token for it.
    const csrfToken = generateToken(req);

    await saveSession(req);

    return res.status(200).json({
      message: "You’re logged in.",
      user: {
        id: user._id.toString(),
        name: user.name || "",
        email: user.email,
        address: user.address || "",
        portfolioUrl: user.portfolioUrl || "",
        linkedinUrl: user.linkedinUrl || "",
        githubUrl: user.githubUrl || "",
        leetcodeUrl: user.leetcodeUrl || "",
        otherProfileUrl: user.otherProfileUrl || "",
      },
      csrfToken,
    });
  } catch (error) {
    console.error("Login failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to log in right now. Please try again later.",
    });
  }
}

async function googleSignIn(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return res.status(500).json({
      error: "Google sign-in is not configured on the server.",
    });
  }

  let payload;

  try {
    const ticket = await googleAuthClient.verifyIdToken({
      idToken: req.body.credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({
      error: "Google sign-in could not be verified. Please try again.",
    });
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    return res.status(401).json({
      error: "Use a Google account with a verified email address.",
    });
  }

  try {
    const email = payload.email.trim().toLowerCase();
    let user = await User.findOne({ googleId: payload.sub });

    if (!user) {
      user = await User.findOne({ email });

      if (user?.googleId && user.googleId !== payload.sub) {
        return res.status(409).json({
          error: "This email is linked to a different Google account.",
        });
      }

      if (!user) {
        user = await User.create({
          email,
          name: payload.name || "",
          googleId: payload.sub,
        });
      } else {
        user.googleId = payload.sub;
        if (!user.name && payload.name) user.name = payload.name;
        await user.save();
      }
    }

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    const csrfToken = generateToken(req);
    await saveSession(req);

    return res.status(200).json({
      message: "You’re logged in.",
      user: {
        id: user._id.toString(),
        name: user.name || "",
        email: user.email,
        address: user.address || "",
        portfolioUrl: user.portfolioUrl || "",
        linkedinUrl: user.linkedinUrl || "",
        githubUrl: user.githubUrl || "",
        leetcodeUrl: user.leetcodeUrl || "",
        otherProfileUrl: user.otherProfileUrl || "",
      },
      csrfToken,
    });
  } catch (error) {
    console.error("Google sign-in failed:", error?.name || "UnknownError");

    if (error?.code === 11000) {
      return res.status(409).json({
        error: "This Google account could not be linked. Please try again.",
      });
    }

    return res.status(500).json({
      error: "Unable to sign in with Google right now. Please try again.",
    });
  }
}

async function getCurrentUser(req, res) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Not signed in.",
    });
  }

  try {
    const user = await User.findById(req.session.userId).select(
      "name email address portfolioUrl linkedinUrl githubUrl leetcodeUrl otherProfileUrl",
    );

    if (!user) {
      return res.status(401).json({
        error: "Not signed in.",
      });
    }

    return res.status(200).json({
      user: {
        id: user._id.toString(),
        name: user.name || "",
        email: user.email,
        address: user.address || "",
        portfolioUrl: user.portfolioUrl || "",
        linkedinUrl: user.linkedinUrl || "",
        githubUrl: user.githubUrl || "",
        leetcodeUrl: user.leetcodeUrl || "",
        otherProfileUrl: user.otherProfileUrl || "",
      },
    });
  } catch (error) {
    console.error("Session restore failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to check sign-in status right now.",
    });
  }
}

async function updateProfile(req, res) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Not signed in." });
  }

  try {
    const user = await User.findById(req.session.userId);

    if (!user) {
      return res.status(401).json({ error: "Not signed in." });
    }

    user.set({
      name: req.body.name,
      address: req.body.address,
      portfolioUrl: req.body.portfolioUrl,
      linkedinUrl: req.body.linkedinUrl,
      githubUrl: req.body.githubUrl,
      leetcodeUrl: req.body.leetcodeUrl,
      otherProfileUrl: req.body.otherProfileUrl,
    });
    await user.save();

    return res.status(200).json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        address: user.address,
        portfolioUrl: user.portfolioUrl,
        linkedinUrl: user.linkedinUrl,
        githubUrl: user.githubUrl,
        leetcodeUrl: user.leetcodeUrl,
        otherProfileUrl: user.otherProfileUrl,
      },
    });
  } catch (error) {
    console.error("Profile update failed:", error?.name || "UnknownError");

    return res.status(500).json({
      error: "Unable to save profile changes right now.",
    });
  }
}

function logout(req, res) {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout failed:", error?.name || "UnknownError");

      return res.status(500).json({
        error: "Unable to log out right now. Please try again.",
      });
    }

    res.clearCookie("jobtrack.sid", { path: "/" });

    return res.status(200).json({
      message: "You’re logged out.",
    });
  });
}

module.exports = {
  getCsrfToken,
  register,
  login,
  googleSignIn,
  getCurrentUser,
  updateProfile,
  logout,
};
