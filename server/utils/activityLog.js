import { ActivityLog } from "../models/ActivityLog.js";

export const logActivity = async ({
	createdBy,
	action,
	summary,
	campaignId,
	leadIds = [],
	metadata = null,
}) => {
	try {
		await ActivityLog.create({
			createdBy: createdBy._id,
			action,
			summary,
			campaignId,
			leadIds,
			metadata,
		});
	} catch (err) {
		console.error("logActivity failed:", err.message);
	}
};
