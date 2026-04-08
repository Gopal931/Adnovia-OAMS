import express from "express";
import { getCampaignActivity } from "../controllers/activity.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/:id/activity", checkLogin, checkIsAdmin, getCampaignActivity);

export default router;
