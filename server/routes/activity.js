import express from "express";
import {
	getCampaignActivity,
	getActivityDetail,
	getActivityLeads,
	getActivityMonths,
} from "../controllers/activity.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();
router.get("/:id/activity/months", checkLogin, checkIsAdmin, getActivityMonths);
router.get("/:id/activity", checkLogin, checkIsAdmin, getCampaignActivity);
router.get("/:id/activity/:logId", checkLogin, checkIsAdmin, getActivityDetail);
router.get(
	"/:id/activity/:logId/leads",
	checkLogin,
	checkIsAdmin,
	getActivityLeads
);

export default router;
