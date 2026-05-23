const express=require("express")
const router=express().router
const runCode=require("../util/runCode")
const rateLimiter = require("../middleware/rateLimiter")
router.use(rateLimiter)
router.post("/run",runCode)
module.exports=router