import express from "express";

import {
	getLeadsByCampaign,
	uploadLead,
	getFailedLeads,
	getSessionStats,
	getAllLeads,
	moveLeadsToCampaign,
	getLeadCampaigns,
	getLeadStageCounts,
	moveLeadsToNextStage,
	assignCallerToLeads,
	moveLeadsToPreviousStage,
	updateLead,
	deleteLead,
	deleteLeadAction,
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
router.post("/batch-upload/:id", checkLogin, checkIsAdmin, uploadLead);
router.get("/failed/:id", checkLogin, getFailedLeads);
router.get("/session-stats/:id", checkLogin, checkIsAdmin, getSessionStats);
router.get("/all", checkLogin, checkIsAdmin, getAllLeads);
router.post("/move-to-campaign", checkLogin, checkIsAdmin, moveLeadsToCampaign);
router.get("/:id/campaigns", checkLogin, getLeadCampaigns);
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
router.delete("/:id", checkLogin, checkIsAdmin, deleteLeadAction);
router.get("/recording-upload-url", checkLogin, getRecordingUploadUrl);
router.post("/add-call/:id", checkLogin, addCall);
router.get("/:id/call-logs", checkLogin, getLeadCallLogs);
router.get("/:id/caller-history", checkLogin, getLeadCallerHistory);
router.get("/:id", checkLogin, getLeadById);

export default router;
