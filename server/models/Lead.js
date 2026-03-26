import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
	{
		firstName: {
			type: String,
			required: true,
		},
		middleName: {
			type: String,
		},
		lastName: {
			type: String,
		},
		sourceOfLead: {
			type: String,
			required: true,
		},
		city: {
			type: String,
			required: true,
		},
		class: {
			type: String,
			required: true,
		},
		stream: {
			type: String,
			required: true,
		},
		schoolName: {
			type: String,
			required: true,
		},
		dateOfTest: {
			type: Date,
		},
		placeOfTest: {
			type: String,
		},
		studentMobile: {
			type: String,
			// required: true,
		},
		parentMobile: {
			type: String,
			// required: true,
		},
		whatsappNumber: {
			type: String,
			// required: true,
		},
		contactPerson: {
			type: String,
			required: true,
		},
		marksObtained: {
			// marks obtained in the test
			type: Number,
		},
		leadStatus: {
			type: String,
			enum: [
				"New",
				"Contacted",
				"Interested",
				"Not Interested",
				"Converted",
			],
			default: "New",
		},
		campaignId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Campaign",
		},
		interestedInEngineering: {
			type: Boolean,
		},
		bootCampAttended: {
			type: Boolean,
		},
		lastCallDate: {
			type: Date,
		},
		stage: {
			type: String,
			// required: true,
		},
		remarks: [
			{
				type: String,
			},
		],
	},
	{ timestamps: true }
);

export const Lead = mongoose.model("Lead", leadSchema);
