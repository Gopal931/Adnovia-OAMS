import mongoose from "mongoose";

const paymentContractSchema = new mongoose.Schema(
	{
		installationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "PhysicalInstallation",
			default: null,
		},
		agreementId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "AaAgreement",
			default: null,
		},

		paymentFrequency: {
			type: String,
			enum: ["Monthly", "Quarterly", "Half-Yearly", "Yearly"],
			required: true,
		},
		rentAmount: {
			type: Number,
			required: true,
		},
		contractStartDate: {
			type: Date,
			required: true,
		},
		nextDueDate: {
			type: Date,
		},

		totalPaymentsMade: {
			type: Number,
			default: 0,
		},
		lastPaymentDate: {
			type: Date,
			default: null,
		},
	},
	{ timestamps: true }
);

paymentContractSchema.index({ installationId: 1 });
paymentContractSchema.index({ agreementId: 1 });
paymentContractSchema.index({ nextDueDate: 1 });

export const PaymentContract = mongoose.model(
	"PaymentContract",
	paymentContractSchema
);
