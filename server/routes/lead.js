import express from "express";

import {
	getLeadsByCampaign,
	uploadLeadBatch,
	getFailedLeads,
	deleteFailedLeads,
} from "../controllers/lead.controller.js";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post("/batch-upload/:id", checkLogin, checkIsAdmin, uploadLeadBatch);
router.get("/failed/:id", checkLogin, checkIsAdmin, getFailedLeads);
router.get("/campaign/:id", checkLogin, checkIsAdmin, getLeadsByCampaign);
router.delete("/failed/:id", checkLogin, checkIsAdmin, deleteFailedLeads);

export default router;
