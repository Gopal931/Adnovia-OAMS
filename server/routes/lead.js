import express from "express";

import {
	getLeadsByCampaign,
	uploadLeadBatch,
	getFailedLeads,
	deleteFailedLeads,
} from "../controllers/lead.controller.js";
import { checkLogin } from "../middleware/auth.js";

const router = express.Router();

router.post("/batch-upload/:id", checkLogin, uploadLeadBatch);
router.get("/failed/:id", checkLogin, getFailedLeads);
router.get("/campaign/:id", checkLogin, getLeadsByCampaign);
router.delete("/failed/:id", checkLogin, deleteFailedLeads);

export default router;
