import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
	{
		firstName: {
			type: String,
			required: true,
			trim: true,
			lowercase: true,
		},

		middleName: {
			type: String,
			trim: true,
			lowercase: true,
		},

		lastName: {
			type: String,
			trim: true,
			lowercase: true,
		},

		sourceOfLead: {
			type: String,
			enum: ["School", "TTN", "Data Handover", "BTL"],
		},

		city: {
			type: String,
		},

		class: {
			type: String,
		},

		stream: {
			type: String,
		},

		schoolName: {
			type: String,
		},

		studentMobile: {
			type: String,
		},

		parentMobile: {
			type: String,
		},

		whatsappNumber: {
			type: String,
		},

		contactPerson: {
			type: String,
			required: true,
		},

		isDeleted: {
			type: Boolean,
			default: false,
		},
	},
	{ timestamps: true }
);
leadSchema.index(
	{
		studentMobile: 1,
		parentMobile: 1,
		whatsappNumber: 1,
		firstName: 1,
	},
	{
		unique: true,
		partialFilterExpression: { isDeleted: false },
	}
);
leadSchema.index({ createdAt: -1 });
leadSchema.index({ firstName: 1 });
leadSchema.index({ studentMobile: 1 });
leadSchema.index({ parentMobile: 1 });
leadSchema.index({ whatsappNumber: 1 });
export const Lead = mongoose.model("Lead", leadSchema);
