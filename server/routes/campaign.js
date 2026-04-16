import express from "express";

import {
	createCampaign,
	getCampaigns,
	updateCampaign,
	updateCampaignStatus,
	getCampaignById,
	updateCampaignCallers,
	getCampaignCallers,
} from "../controllers/campaign.controller.js";
import { checkIsAdmin, checkLogin } from "../middleware/auth.js";

const router = express.Router();

router.post("/create-campaign", checkLogin, checkIsAdmin, createCampaign);
router.put("/update-campaign/:id", checkLogin, checkIsAdmin, updateCampaign);
router.patch("/:id/status", checkLogin, checkIsAdmin, updateCampaignStatus);
router.get("/get-campaigns", checkLogin, getCampaigns);
router.get("/:id/callers", checkLogin, getCampaignCallers);
router.patch("/:id/callers", checkLogin, checkIsAdmin, updateCampaignCallers);
router.get("/:id", checkLogin, getCampaignById);
export default router;
