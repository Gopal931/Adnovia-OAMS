import mongoose from "mongoose";

const callLogsSchema = new mongoose.Schema(
	{
		campaignLeadId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "CampaignLead",
			required: true,
		},
		callerId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		leadStatusAfterCall: {
			type: Number,
			enum: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
			default: 0,
		},
		stage: {
			type: Number,
			default: null,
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
		callPickedBy: { type: String, default: null },
		feeDiscussion: { type: String, default: null },
		scopeOfDegree: { type: String, default: null },
		programDetails: { type: String, default: null },
		campusLocation: { type: String, default: null },
		uspsExplained: { type: String, default: null },
		nextAction: { type: String, default: null },
		followUpDate: { type: Date, default: null },
		followUpTime: { type: String, default: null },
	},
	{ timestamps: true }
);

export const CallLogs = mongoose.model("CallLogs", callLogsSchema);
