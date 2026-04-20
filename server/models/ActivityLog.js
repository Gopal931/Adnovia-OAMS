import mongoose from "mongoose";
import { activityLogActions } from "../constants/index.js";

const activityLogSchema = new mongoose.Schema(
	{
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},

		action: {
			type: Number,
			required: true,
			index: true,
			enum: Object.values(activityLogActions),
		},

		summary: {
			type: String,
			required: true,
		},

		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
			required: true,
			index: true,
		},

		// MongoDB document size limit is 16MB
		leadIds: {
			type: [mongoose.Schema.Types.ObjectId],
			ref: "Lead",
			default: [],
		},

		// changes: {
		// 	before: { type: Object, default: null },
		// 	after: { type: Object, default: null },
		// },

		metadata: {
			type: Object,
			default: null,
		},
	},
	{
		timestamps: { createdAt: true, updatedAt: false },
	}
);

activityLogSchema.index({ campaignId: 1, createdAt: -1 });
activityLogSchema.index({ campaignId: 1, action: 1, createdAt: -1 });
activityLogSchema.index({ createdBy: 1, createdAt: -1 });
activityLogSchema.index({ campaignId: 1, leadIds: 1, createdAt: -1 });

export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
