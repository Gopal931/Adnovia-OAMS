import express from "express";
import {
	getCallerDashboard,
	getCallerCallsChart,
	getAdminDashboard,
	getAdminActivityChart,
} from "../controllers/dashboard.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/caller", checkLogin, getCallerDashboard);
router.get("/caller/calls", checkLogin, getCallerCallsChart);

router.get("/admin", checkLogin, checkIsAdmin, getAdminDashboard);
router.get("/admin/activity", checkLogin, checkIsAdmin, getAdminActivityChart);

export default router;
