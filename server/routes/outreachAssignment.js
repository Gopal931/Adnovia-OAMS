import express from "express";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";
import {
	getAssignments,
	createOutreachAssignment,
	updateOutreachAssignment,
	deleteOutreachAssignment,
	getAssignmentStats,
} from "../controllers/outreachAssignment.controller.js";

const router = express.Router();

router.get("/assignments/stats", checkLogin, checkIsAdmin, getAssignmentStats);
router.get("/assignments", checkLogin, checkIsAdmin, getAssignments);
router.put(
	"/assignments/:id",
	checkLogin,
	checkIsAdmin,
	updateOutreachAssignment
);

router.delete(
	"/assignments/:id",
	checkLogin,
	checkIsAdmin,
	deleteOutreachAssignment
);
router.post("/assignments", checkLogin, checkIsAdmin, createOutreachAssignment);

export default router;
