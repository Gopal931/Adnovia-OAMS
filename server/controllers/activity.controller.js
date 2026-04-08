import mongoose from "mongoose";
import { ActivityLog } from "../models/ActivityLog.js";
import { activityLogActionsNumToStr } from "../constants/index.js";

export const getCampaignActivity = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { page = 1, limit = 20 } = req.query;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const numericPage = Number(page);
		const numericLimit = Number(limit);

		const [logs, total] = await Promise.all([
			ActivityLog.find({ campaignId })
				.populate("createdBy", "firstName lastName email role")
				.sort({ createdAt: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit),
			ActivityLog.countDocuments({ campaignId }),
		]);

		const data = logs.map(log => ({
			...log.toObject(),
			actionText: activityLogActionsNumToStr[log.action],
		}));

		res.status(200).json({
			success: true,
			data,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
			},
		});
	} catch (err) {
		console.error("getCampaignActivity error:", err);
		res.status(500).json({ message: "Failed to fetch activity logs" });
	}
};
