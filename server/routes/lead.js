import express from "express";

import {
	getLeadsByCampaign,
	uploadLeadBatch,
	getFailedLeads,
	getSessionStats,
	getLeadStageCounts,
	moveLeadsToNextStage,
	assignCallerToLeads,
	moveLeadsToPreviousStage,
	updateLead,
	deleteLead,
	deleteLeads,
	createUploadSession,
	getRecordingUploadUrl,
	getLeadById,
	getLeadCallerHistory,
	addCall,
	getLeadCallLogs,
} from "../controllers/lead.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/session", checkLogin, checkIsAdmin, createUploadSession);
router.post("/batch-upload/:id", checkLogin, checkIsAdmin, uploadLeadBatch);
router.get("/failed/:id", checkLogin, getFailedLeads);
router.get("/session-stats/:id", checkLogin, checkIsAdmin, getSessionStats);
router.get("/campaign/:id", checkLogin, getLeadsByCampaign);
router.get("/stage-counts/:id", checkLogin, getLeadStageCounts);
router.patch("/move-stage", checkLogin, checkIsAdmin, moveLeadsToNextStage);
router.patch("/assign-caller", checkLogin, checkIsAdmin, assignCallerToLeads);
router.patch(
	"/move-stage-back",
	checkLogin,
	checkIsAdmin,
	moveLeadsToPreviousStage
);
router.put("/update-lead/:id", checkLogin, updateLead);
router.delete("/delete-lead/:id", checkLogin, checkIsAdmin, deleteLead);
router.delete("/delete-leads", checkLogin, checkIsAdmin, deleteLeads);
router.get("/recording-upload-url", checkLogin, getRecordingUploadUrl);
router.post("/add-call/:id", checkLogin, addCall);
router.get(
	"/:id/caller-history",
	checkLogin,
	checkIsAdmin,
	getLeadCallerHistory
);
router.get("/:id/call-logs", checkLogin, getLeadCallLogs);
router.get("/:id", checkLogin, getLeadById);

export default router;
