const { csrfSync } = require("csrf-sync");

const { generateToken, csrfSynchronisedProtection, invalidCsrfTokenError } =
  csrfSync();

module.exports = {
  generateToken,
  csrfSynchronisedProtection,
  invalidCsrfTokenError,
};
