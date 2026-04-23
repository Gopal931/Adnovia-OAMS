import express from "express";
import {
	getSummaryStats,
	getMemberPerformance,
	getOverallReport,
	getLeadStatusReport,
} from "../controllers/report.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/stats", checkLogin, checkIsAdmin, getSummaryStats);
router.get(
	"/member-performance",
	checkLogin,
	checkIsAdmin,
	getMemberPerformance
);
router.get("/overall", checkLogin, checkIsAdmin, getOverallReport);
router.get("/lead-status", checkLogin, checkIsAdmin, getLeadStatusReport);

export default router;
