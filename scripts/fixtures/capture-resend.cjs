// Redirect only Resend calls from the acceptance test's Next.js subprocess.
const originalFetch = globalThis.fetch;
globalThis.fetch = function (input, options) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return originalFetch(url === "https://api.resend.com/emails" ? process.env.TEST_RESEND_INBOX : input, options);
};
