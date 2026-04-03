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
			type: Number,
			enum: [1, 2, 3],
			default: 1,
		},
		assignedCaller: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
		},
		isDeleted: {
			type: Boolean,
			default: false,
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
