const rateLimit = require(
  "express-rate-limit"
);

// LIMITATION: all limits below keep their counters in this process's
// memory (express-rate-limit's default store). They reset on restart and
// are not shared between instances, so they give no distributed
// protection. A shared store (e.g. Redis) was deliberately not added in
// P5 and needs separate approval.

exports.authLimiter = rateLimit({

  windowMs:
    15 * 60 * 1000,

  max: 10,

  // Chatbot tokens have their own limit (below): refreshing one every
  // few minutes while chatting must not use up the login/signup budget.
  // req.path is relative to the /api/auth mount.
  skip: (req) =>
    req.path === "/chatbot-token",

  message: {
    success: false,
    message:
      "Too many requests. Try again later."
  }
});

exports.historyLimiter = rateLimit({

  windowMs:
    15 * 60 * 1000,

  max: 50,

  message: {
    success: false,
    message:
      "Too many uploads."
  }
});

// Chatbot token issuance (P5). A token lasts 3 minutes, so an active chat
// needs about 5 per 15 minutes; 30 leaves room for several tabs.
exports.chatbotTokenLimiter = rateLimit({

  windowMs:
    15 * 60 * 1000,

  max: 30,

  message: {
    success: false,
    message:
      "Too many requests. Try again later."
  }
});

// Contact form (P5): 10 messages per 15 minutes per IP.
exports.contactLimiter = rateLimit({

  windowMs:
    15 * 60 * 1000,

  max: 10,

  message: {
    success: false,
    message:
      "Too many messages. Please try again later."
  }
});
