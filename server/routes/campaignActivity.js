import express from "express";
import {
	getCampaignActivity,
	getActivityDetail,
	getActivityLeads,
	getActivityMonths,
} from "../controllers/campaignActivity.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();
router.get("/:id/months", checkLogin, checkIsAdmin, getActivityMonths);
router.get("/:id", checkLogin, checkIsAdmin, getCampaignActivity);
router.get("/:id/:logId", checkLogin, checkIsAdmin, getActivityDetail);
router.get("/:id/:logId/leads", checkLogin, checkIsAdmin, getActivityLeads);

export default router;
