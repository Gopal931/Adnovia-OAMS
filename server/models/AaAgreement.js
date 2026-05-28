import mongoose from "mongoose";

const aaAgreementSchema = new mongoose.Schema(
	{
		locationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Location",
			required: true,
		},
		agreementDate: {
			type: Date,
		},
		driveLink: {
			type: String,
			trim: true,
		},
		paymentType: {
			type: String,
			enum: ["One-Time", "Recurring"],
			required: true,
		},
		status: {
			type: String,
			enum: ["Pending", "Approved"],
			default: "Pending",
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

aaAgreementSchema.index({ locationId: 1 });
aaAgreementSchema.index({ status: 1 });

export const AaAgreement = mongoose.model("AaAgreement", aaAgreementSchema);
