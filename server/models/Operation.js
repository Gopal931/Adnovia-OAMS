import mongoose from "mongoose";

const operationSchema = new mongoose.Schema(
	{
		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
			required: false,
			default: null,
			index: true,
		},
		uploadedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		uploadSessionId: {
			type: mongoose.Schema.Types.ObjectId,
			required: true,
			index: true,
		},
		batchNumber: {
			type: Number,
			required: true,
		},
		totalBatches: {
			type: Number,
			required: true,
		},
		leadIds: [
			{
				type: mongoose.Schema.Types.ObjectId,
				ref: "Lead",
			},
		],
		totalLeads: {
			type: Number,
			default: 0,
		},
		status: {
			type: String,
			enum: ["pending", "completed", "failed"],
			default: "pending",
		},
		failedReason: {
			type: String,
		},
	},
	{ timestamps: true }
);

export const Operation = mongoose.model("Operation", operationSchema);
