import mongoose from "mongoose";

const callLogsSchema = new mongoose.Schema(
	{
		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
			required: true,
		},
		leadId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Lead",
			required: true,
		},
		callerId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		leadStatusAfterCall: {
			type: String, // (Contacted / Interested / Not Interested / Converted)
			required: true,
		},
		callRecordingUrl: {
			type: String,
		},
		callDate: {
			type: Date,
			default: Date.now,
		},
		remarks: {
			type: String,
		},
	},
	{ timestamps: true }
);

export const CallLogs = mongoose.model("CallLogs", callLogsSchema);
