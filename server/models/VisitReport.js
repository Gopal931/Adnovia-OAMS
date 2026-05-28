import mongoose from "mongoose";

const visitReportSchema = new mongoose.Schema(
	{
		// executiveId: {
		// 	type: mongoose.Schema.Types.ObjectId,
		// 	ref: "User",
		// 	required: true,
		// },

		// teamId: {
		// 	type: mongoose.Schema.Types.ObjectId,
		// 	ref: "OutreachTeam",
		// 	required: true,
		// },

		assignmentId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "OutreachAssignment",
			required: true,
		},

		// visitType: {
		// 	type: String,
		// 	enum: ["school", "shop"],
		// 	required: true,
		// },

		locationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Location",
			required: true,
		},

		// dateOfVisit: {
		// 	type: Date,
		// 	required: true,
		// },
		// reasonForVisit: {
		// 	type: String,
		// 	trim: true,
		// },
		outcome: {
			type: String,
			trim: true,
		},
		travelDetails: {
			type: String,
			trim: true,
		},
		feesDistance: {
			type: Number,
			default: 0,
		},

		followupDate: {
			type: Date,
			default: null,
		},
		remarks: {
			type: String,
			trim: true,
		},

		reviewStatus: {
			type: String,
			enum: [
				"pending",
				"under_review",
				"approved",
				"rejected",
				"completed",
			],
			default: "pending",
		},
		currentLevel: {
			type: String,
			enum: ["reviewer", "admin"],
			default: "reviewer",
		},
		submittedTo: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "ReportReviewersTeam",
			default: null,
		},
		reviewedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			default: null,
		},
		reviewedAt: {
			type: Date,
			default: null,
		},
	},
	{ timestamps: true }
);

visitReportSchema.index({ executiveId: 1, createdAt: -1 });
visitReportSchema.index({ assignmentId: 1, createdAt: -1 });
// visitReportSchema.index({ teamId: 1, createdAt: -1 });
visitReportSchema.index({ locationId: 1, createdAt: -1 });
visitReportSchema.index({ reviewStatus: 1, currentLevel: 1 });
visitReportSchema.index({ visitType: 1, createdAt: -1 });

export const VisitReport = mongoose.model("VisitReport", visitReportSchema);
