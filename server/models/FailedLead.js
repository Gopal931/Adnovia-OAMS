import mongoose from "mongoose";

const failedLeadSchema = new mongoose.Schema(
	{
		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
			required: false,
			default: null,
			index: true,
		},
		operationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Operation",
			required: true,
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
		data: {
			type: Object,
			required: true,
		},
		failedReason: {
			type: String,
			required: true,
		},
	},
	{ timestamps: true }
);

export const FailedLead = mongoose.model("FailedLead", failedLeadSchema);
