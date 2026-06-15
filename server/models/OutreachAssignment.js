import mongoose from "mongoose";
import { ASSIGNMENT_REASONS } from "../constants/index.js";
const outreachAssignmentSchema = new mongoose.Schema(
	{
		centerName: {
			type: String,
			required: true,
		},
		city: {
			type: String,
			required: true,
		},
		address: { type: String, required: true },
		locationType: {
			type: String,
			required: true,
		},
		reviewedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			default: null,
		},
		reason: {
			type: String,
			enum: ASSIGNMENT_REASONS,
			required: true,
		},
		date: {
			type: Date,
			required: true,
		},
		executive_details: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		members: [
			{
				type: mongoose.Schema.Types.ObjectId,
				ref: "User",
			},
		],
		status: {
			type: String,
			enum: ["pending", "under_review", "completed", "cancelled"],
			default: "pending",
		},
		isActive: {
			type: Boolean,
			default: true,
		},
	},
	{ timestamps: true }
);

outreachAssignmentSchema.index({ executive_details: 1, date: -1 });
outreachAssignmentSchema.index({ date: -1 });
const OutreachAssignment = mongoose.model(
	"OutreachAssignment",
	outreachAssignmentSchema
);

export default OutreachAssignment;
