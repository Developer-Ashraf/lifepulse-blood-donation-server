const express = require("express");
const { issueJwtToken } = require("./auth.controller");

const router = express.Router();

router.post("/jwt", issueJwtToken);

module.exports = router;
