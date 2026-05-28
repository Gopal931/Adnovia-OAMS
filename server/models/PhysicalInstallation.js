import mongoose from "mongoose";

const measurementsSchema = new mongoose.Schema(
	{
		width: { type: Number },
		height: { type: Number },
	},
	{ _id: false }
);

const physicalInstallationSchema = new mongoose.Schema(
	{
		// must point to a Location with locationType = "shop"
		locationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Location",
			required: true,
		},
		type: {
			type: String,
			enum: ["Flex", "Standee"],
			required: true,
		},
		measurements: {
			type: measurementsSchema,
			default: () => ({}),
		},
		areaSqft: {
			type: Number,
		},
		installationDate: {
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

physicalInstallationSchema.index({ locationId: 1 });
physicalInstallationSchema.index({ status: 1 });

export const PhysicalInstallation = mongoose.model(
	"PhysicalInstallation",
	physicalInstallationSchema
);