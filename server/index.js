import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { APP_CONFIG } from "./config/env.js";
import { connectToMongoDB } from "./config/mongo.js";

import authRoutes from "./routes/auth.js";

const app = express();
const PORT = APP_CONFIG.PORT || 5005;

app.use(
	cors({
		origin: [APP_CONFIG.FRONTEND_URL],
		credentials: true,
	})
);
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/api/auth", authRoutes);

app.get("/", (_req, res) => {
	res.send("Server is working for OMAS");
});

const startServer = async () => {
	try {
		await connectToMongoDB();
		app.listen(PORT, () => {
			console.log(`Server is running on port ${PORT}`);
		});
	} catch (error) {
		console.error("Server startup failed:", error.message);
		process.exit(1);
	}
};

startServer();
