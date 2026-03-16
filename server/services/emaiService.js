import nodemailer from "nodemailer";
import { APP_CONFIG } from "../config/env.js";
import agenda from "../config/agenda.js";

// Create a transporter using environment variables or default test account
let transporter;

const createTransporter = async () => {
	if (APP_CONFIG.isProduction) {
		return (transporter = nodemailer.createTransport({
			service: "Mailjet",
			auth: {
				user: APP_CONFIG.EMAIL_USER,
				pass: APP_CONFIG.EMAIL_PASS,
			},
		}));
	} else if (APP_CONFIG.isTest) {
		return (transporter = nodemailer.createTransport({
			host: APP_CONFIG.EMAIL_HOST,
			port: APP_CONFIG.EMAIL_PORT,
			auth: {
				user: APP_CONFIG.EMAIL_USER,
				pass: APP_CONFIG.EMAIL_PASS,
			},
		}));
	} else {
		return (transporter = nodemailer.createTransport({
			host: APP_CONFIG.EMAIL_HOST || "localhost",
			port: APP_CONFIG.EMAIL_PORT,
			secure: false,
			auth: null,
		}));
	}
};

// Initialize transporter
export const initEmailService = async () => {
	transporter = await createTransporter();
	return transporter;
};

// Internal function to actually send the email (used by the job)
export const sendEmailDirect = async ({ to, subject, html }) => {
	if (!transporter) {
		transporter = await createTransporter();
	}

	const mailOptions = {
		from: APP_CONFIG.EMAIL_FROM || "noreply@sm360.com",
		to: Array.isArray(to) ? to.join(", ") : to,
		subject,
		html,
	};

	try {
		const info = await transporter.sendMail(mailOptions);
		console.log(
			`Email sent to ${mailOptions.to}. Message ID: ${info.messageId}`
		);
		// If using Ethereal, show the preview URL
		if (info.preview) {
			console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
		}
		return info;
	} catch (error) {
		console.error("Error sending email:", error);
		throw error;
	}
};

// Send an email (now uses Agenda queue)
export const sendEmail = async ({ to, subject, html }) => {
	try {
		const job = await agenda.now("send-email", {
			to,
			subject,
			html,
		});
		console.log("Email job scheduled:", job.attrs._id);
		return job;
	} catch (error) {
		console.error("Error scheduling email job:", error);
		throw error;
	}
};

export default {
	initEmailService,
	sendEmail,
	sendEmailDirect,
};
