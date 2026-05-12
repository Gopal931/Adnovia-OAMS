import express from "express";
import {
	getCallerDashboard,
	getCallerCallsChart,
	getAdminDashboard,
	getAdminActivityChart,
	getAdminActivityChartDetails,
	getCallerCallsChartDetails,
} from "../controllers/dashboard.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/caller-dashboard", checkLogin, getCallerDashboard);
router.get("/caller-dashboard/calls-chart", checkLogin, getCallerCallsChart);

router.get("/admin-dashboard", checkLogin, checkIsAdmin, getAdminDashboard);
router.get(
	"/admin-dashboard/activity-chart",
	checkLogin,
	checkIsAdmin,
	getAdminActivityChart
);
router.get(
	"/admin-dashboard/activity-chart/details",
	checkLogin,
	checkIsAdmin,
	getAdminActivityChartDetails
);
router.get(
	"/caller-dashboard/calls-chart/details",
	checkLogin,
	getCallerCallsChartDetails
);
export default router;
