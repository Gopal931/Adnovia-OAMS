import { CampaignActivity } from "../models/CampaignActivity.js";
import { LeadActivity } from "../models/LeadActivity.js";

export const logCampaignActivity = async ({
	createdBy,
	action,
	summary,
	campaignId,
	leadIds = [],
	metadata = null,
}) => {
	try {
		await CampaignActivity.create({
			createdBy: createdBy._id,
			action,
			summary,
			campaignId,
			leadIds,
			metadata,
		});
	} catch (err) {
		console.error("logCampaignActivity failed:", err.message);
	}
};

export const logLeadActivity = async ({
	createdBy,
	action,
	summary,
	leadId,
	metadata = null,
}) => {
	try {
		await LeadActivity.create({
			createdBy: createdBy._id,
			action,
			summary,
			leadId,
			metadata,
		});
	} catch (err) {
		console.error("logLeadActivity failed:", err.message);
	}
};
