import mongoose from "mongoose";

const reportReviewersTeamSchema = new mongoose.Schema(
	{
		teamName: {
			type: String,
			required: true,
			trim: true,
		},
		teamLeader: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		reviewerMember: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
	},
	{ timestamps: { createdAt: true, updatedAt: false } }
);

export const ReportReviewersTeam = mongoose.model(
	"ReportReviewersTeam",
	reportReviewersTeamSchema
);
