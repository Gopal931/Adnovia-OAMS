import mongoose from "mongoose";
const contactSchema = new mongoose.Schema(
	{
		name: { type: String, trim: true },
		email: { type: String, trim: true, lowercase: true },
		phone: { type: String, trim: true },
	},
	{ _id: false }
);

const studentsCountSchema = new mongoose.Schema(
	{
		plus2: { type: Number, default: 0 },
		nonMedical: { type: Number, default: 0 },
		commerce: { type: Number, default: 0 },
		arts: { type: Number, default: 0 },
	},
	{ _id: false }
);

const instituteDetailsSchema = new mongoose.Schema(
	{
		board: {
			type: String,
			enum: ["CBSE", "ICSE", "State"],
		},
		ownershipType: {
			type: String,
			enum: ["Private", "Government", "Semi-Government"],
		},
		contactDetails: {
			type: [contactSchema],
			default: [],
		},
		studentsCount: {
			type: studentsCountSchema,
			default: () => ({}),
		},
	},
	{ _id: false, timestamps: true }
);

const shopContactSchema = new mongoose.Schema(
	{
		name: { type: String, trim: true },
		email: { type: String, trim: true, lowercase: true },
		phone: { type: String, trim: true },
	},
	{ _id: false }
);

const shopDetailsSchema = new mongoose.Schema(
	{
		pointOfContact: { type: String, trim: true },
		contactDetails: {
			type: shopContactSchema,
			default: () => ({}),
		},
		activityType: {
			type: String,
			enum: ["installation", "agreement", "both"],
		},
		agreementIds: [
			{
				type: mongoose.Schema.Types.ObjectId,
				ref: "AaAgreement",
			},
		],
		installationIds: [
			{
				type: mongoose.Schema.Types.ObjectId,
				ref: "PhysicalInstallation",
			},
		],
	},
	{ _id: false, timestamps: true }
);

const locationSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			required: true,
			trim: true,
		},
		locationType: {
			type: String,
			enum: ["institute", "shop"],
			required: true,
		},
		city: {
			type: String,
			trim: true,
		},
		address: {
			type: String,
			trim: true,
		},

		instituteDetails: {
			type: instituteDetailsSchema,
			default: null,
		},

		shopDetails: {
			type: shopDetailsSchema,
			default: null,
		},
	},
	{ timestamps: true }
);

locationSchema.index({ locationType: 1 });
locationSchema.index({ city: 1 });
locationSchema.index({ name: 1, city: 1 });

export const Location = mongoose.model("Location", locationSchema);
