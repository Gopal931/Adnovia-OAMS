import mongoose from "mongoose";

const campaignSchema = new mongoose.Schema(
	{
		campaignName: {
			type: String,
			required: true,
		},
		campaignDescription: {
			type: String,
			default: "",
		},
		campaignType: {
			type: String,
			required: true,
		},
		campaignStatus: {
			type: String,
			required: true,
		},
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
		},
		assignedToCaller: [
			{
				type: mongoose.Schema.Types.ObjectId,
				ref: "User",
			},
		],
		leadCount: {
			type: Number,
			default: 0,
			min: 0,
		},
		bootcampCampaignMetaData: {
			dateOfCertification: Date,
		},
		addmisionCampignMetaData: {},
		metaData: {
			type: Object,
		},
	},
	{
		timestamps: true,
	}
);

export const Campaign = mongoose.model("Campaign", campaignSchema);
