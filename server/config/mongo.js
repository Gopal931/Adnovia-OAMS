import mongoose from "mongoose";
import { APP_CONFIG } from "./env.js";

export const connectToMongoDB = async () => {
	try {
		await mongoose.connect(APP_CONFIG.MONGO_URI);
		console.log("Connected to MongoDB");
	} catch (error) {
		console.error("MongoDB connection error:", error);
		throw error;
	}
};
