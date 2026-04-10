import express from "express";
import {
	getCallerDashboard,
	getCallerCallsChart,
} from "../controllers/dashboard.controller.js";
import { checkLogin } from "../middleware/auth.js";

const router = express.Router();

router.get("/caller", checkLogin, getCallerDashboard);
router.get("/caller/calls", checkLogin, getCallerCallsChart);

export default router;
