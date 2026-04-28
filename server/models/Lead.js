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
			enum: ["School", "TTN", "Data Handover", "BTL"],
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
			type: Number,
			enum: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
			default: 0,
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
				message: {
					type: String,
					required: true,
				},
				stage: {
					type: Number,
				},
				updatedBy: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},
				timestamp: {
					type: Date,
					default: Date.now,
				},
			},
		],
		callerHistory: [
			{
				action: {
					type: String,
					enum: ["assigned", "reassigned", "removed", "stage-moved"],
					required: true,
				},
				callerFrom: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
					default: null,
				},
				callerTo: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
					default: null,
				},
				stageFrom: {
					type: Number,
				},
				stageTo: {
					type: Number,
				},
				stage: {
					type: Number,
				},
				assignedBy: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "User",
				},
				timestamp: {
					type: Date,
					default: Date.now,
				},
			},
		],
	},
	{ timestamps: true }
);

export const Lead = mongoose.model("Lead", leadSchema);
