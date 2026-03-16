import mongoose from "mongoose";
import User from "../models/User.js";
import bcrypt from "bcrypt";
import { rolesValues, userStatus } from "../constants/index.js";
import { APP_CONFIG } from "../config/env.js";

const createAdmin = async () => {
	await mongoose.connect(APP_CONFIG.MONGO_URI);
	console.log("Connected to MongoDB");
	const email = "arun.goyat@gmail.com";
	const superadmin = await User.findOne({ email: email });
	if (superadmin) {
		console.log("superadmin already exists");
		process.exit(0);
	}

	const hashedPassword = await bcrypt.hash("Holmes@221", 10);

	await User.create({
		firstName: "Arun",
		lastName: "Goyat",
		email: email,
		password: hashedPassword,
		countryCode: "+91",
		mobile: "7894564859",
		status: userStatus.Active,
		role: rolesValues.Admin,
		isSetPassword: true,
	});

	console.log("admin created successfully");
	process.exit(0);
};

createAdmin();
