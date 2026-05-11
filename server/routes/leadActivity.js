import express from "express";
import {
	getLeadActivity,
	getLeadActivityDetail,
	getLeadActivityLeads,
	getLeadActivityMonths,
	getLeadTimeline,
} from "../controllers/leadActivity.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/months", checkLogin, checkIsAdmin, getLeadActivityMonths);
router.get("/", checkLogin, checkIsAdmin, getLeadActivity);
router.get("/timeline/:leadId", checkLogin, checkIsAdmin, getLeadTimeline);
router.get("/:logId", checkLogin, checkIsAdmin, getLeadActivityDetail);
router.get("/:logId/leads", checkLogin, checkIsAdmin, getLeadActivityLeads);

export default router;
