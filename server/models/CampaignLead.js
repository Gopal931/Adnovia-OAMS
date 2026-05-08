import mongoose from "mongoose";

const campaignLeadSchema = new mongoose.Schema(
	{
		leadId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Lead",
			required: true,
		},

		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
			required: true,
		},

		sourceType: {
			type: String,
			enum: ["new", "reused", "moved"],
			default: "new",
		},

		assignedCaller: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
		},

		stage: {
			type: Number,
			enum: [1, 2, 3],
			default: 1,
		},

		leadStatus: {
			type: Number,
			enum: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
			default: 0,
		},

		lastCallDate: {
			type: Date,
		},

		dateOfTest: { type: Date },

		placeOfTest: { type: String },

		marksObtained: { type: Number },

		interestedInEngineering: { type: Boolean },
		bootCampAttended: { type: Boolean },

		remarks: [
			{
				message: String,
				stage: Number,
				updatedBy: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},
				timestamp: {
					type: Date,
					default: Date.now,
				},
			},
		],

		callerHistory: [
			{
				action: {
					type: String,
					enum: ["assigned", "reassigned", "removed", "stage-moved"],
					required: true,
				},

				callerFrom: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},

				callerTo: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},

				stageFrom: Number,
				stageTo: Number,

				assignedBy: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},

				timestamp: {
					type: Date,
					default: Date.now,
				},
			},
		],

		isRemoved: {
			type: Boolean,
			default: false,
		},
	},
	{ timestamps: true }
);

campaignLeadSchema.index({ leadId: 1, campaignId: 1 });
campaignLeadSchema.index({ campaignId: 1, isRemoved: 1 });
campaignLeadSchema.index({ leadId: 1, isRemoved: 1 });

export const CampaignLead = mongoose.model("CampaignLead", campaignLeadSchema);
