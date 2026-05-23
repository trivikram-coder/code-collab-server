const limiter=require("express-rate-limit")

const rateLimiter=limiter({
    windowMs: 60 * 1000, // 1 minute
  max: 10, // limit each IP to 20 requests per minute
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
})
module.exports=rateLimiter