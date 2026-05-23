// middleware/rateLimiter.js

const rateLimit = require("express-rate-limit");

const aiLimiter = rateLimit({
  
  windowMs: 60 * 1000, // 1 minute
  max: 20, // limit each IP to 20 requests per minute
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = aiLimiter;