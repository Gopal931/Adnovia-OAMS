import express from "express";
import {
	checkLogin,
	checkIsAdmin,
	checkHasPermission,
} from "../middleware/auth.js";
import {
	getAssignments,
	createOutreachAssignment,
	updateOutreachAssignment,
	deleteOutreachAssignment,
	getAssignmentMembers,
	getMyAssignments,
	updateMyAssignmentStatus,
} from "../controllers/outreachAssignment.controller.js";
import { permissionValues } from "../constants/index.js";
const router = express.Router();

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

router.get(
	"/my-assignments",
	checkLogin,
	checkHasPermission(permissionValues.OE),
	getMyAssignments
);
router.patch(
	"/my-assignments/:id/status",
	checkLogin,
	checkHasPermission(permissionValues.OE),
	updateMyAssignmentStatus
);
router.get(
	"/my-assignments/:id/members",
	checkLogin,
	checkHasPermission(permissionValues.OE),
	getAssignmentMembers
);
export default router;
