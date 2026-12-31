const express = require("express");
const { handleChat } = require("./chatbot.controller");

const router = express.Router();

router.post("/", handleChat);

module.exports = router;
