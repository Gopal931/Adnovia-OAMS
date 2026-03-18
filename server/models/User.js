import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
	{
		email: {
			type: String,
			required: true,
			unique: true,
		},
		password: {
			type: String,
			required: true,
			select: false,
		},
		firstName: {
			type: String,
			required: true,
		},
		lastName: {
			type: String,
		},
		role: {
			type: Number,
			required: true,
		},
		countryCode: {
			type: String,
			required: true,
		},
		mobile: {
			type: String,
			required: true,
		},
		status: {
			type: Number,
			required: true,
			default: 1, // 1 for active
		},
		isSetPassword: {
			type: Boolean,
			default: false,
		},
		resetPasswordToken: {
			type: String,
		},
		resetPasswordExpires: {
			type: Date,
		},
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
		},
	},
	{ timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;
