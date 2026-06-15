import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { APP_CONFIG } from "./config/env.js";
import { connectToMongoDB } from "./config/mongo.js";
import { getAgenda, initAgenda } from "./config/agenda.js";
import { registerEmailJobs } from "./jobs/email.job.js";
import { initEmailService } from "./services/emaiService.js";

import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/user.js";
import campaignRoutes from "./routes/campaign.js";
import leadRoutes from "./routes/lead.js";
import activityRoutes from "./routes/campaignActivity.js";
import leadActivityRoutes from "./routes/leadActivity.js";
import dashboardRoutes from "./routes/dashboard.js";
import reportRoutes from "./routes/report.js";
import outreachAssignmentRoutes from "./routes/outreachAssignment.js";
import Visit from "./routes/Visits.js";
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

app.use("/api/outreach", outreachAssignmentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/lead", leadRoutes);
app.use("/api/campaign-activity", activityRoutes);
app.use("/api/lead-activity", leadActivityRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/", Visit);
app.get("/", (_req, res) => {
	res.send("Server is working for OMAS");
});

const startServer = async () => {
	try {
		const emailTransport = await initEmailService();
		if (emailTransport) {
			console.log("Email service initialized");
		}

		await connectToMongoDB();
		await initAgenda();
		registerEmailJobs();
		await getAgenda().start();

		app.listen(PORT, () => {
			console.log(`Server is running on port ${PORT}`);
		});
	} catch (error) {
		console.error("Server startup failed:", error.message);
		process.exit(1);
	}
};

const shutdown = async signal => {
	try {
		const agenda = getAgenda();
		await agenda.drain({ timeout: 30000, closeConnection: false });
		console.log(`Agenda drained after ${signal}`);
	} catch (error) {
		console.error(`Error during ${signal} shutdown:`, error.message);
	} finally {
		process.exit(0);
	}
};

process.once("SIGINT", () => {
	void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
	void shutdown("SIGTERM");
});

startServer();
