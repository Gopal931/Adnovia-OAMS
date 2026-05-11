import mongoose from "mongoose";
import { leadActivityActions } from "../constants/index.js";

const leadActivitySchema = new mongoose.Schema(
	{
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},

		leadId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Lead",
			index: true,
		},

		action: {
			type: Number,
			required: true,
			enum: Object.values(leadActivityActions),
			index: true,
		},

		summary: {
			type: String,
			required: true,
			trim: true,
		},

		metadata: {
			type: Object,
			default: null,
		},
	},
	{
		timestamps: { createdAt: true, updatedAt: false },
	}
);

leadActivitySchema.index({ leadId: 1, createdAt: -1 });
leadActivitySchema.index({ leadId: 1, action: 1, createdAt: -1 });
leadActivitySchema.index({ createdBy: 1, createdAt: -1 });

export const LeadActivity = mongoose.model("LeadActivity", leadActivitySchema);
