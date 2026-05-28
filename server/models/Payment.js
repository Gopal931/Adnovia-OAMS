import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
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
		contractId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "PaymentContract",
			default: null,
		},

		amount: {
			type: Number,
			required: true,
		},
		paymentDate: {
			type: Date,
			required: true,
		},
		invoiceNumber: {
			type: String,
			trim: true,
		},
		invoiceLink: {
			type: String,
			trim: true,
		},
		paymentStatus: {
			type: String,
			enum: ["Paid", "Pending"],
			default: "Pending",
		},
	},
	{ timestamps: true }
);

paymentSchema.index({ installationId: 1, createdAt: -1 });
paymentSchema.index({ agreementId: 1, createdAt: -1 });
paymentSchema.index({ contractId: 1, createdAt: -1 });
paymentSchema.index({ paymentStatus: 1 });

export const Payment = mongoose.model("Payment", paymentSchema);
