import nodemailer from "nodemailer";
import { APP_CONFIG } from "../config/env.js";
import { getAgenda } from "../config/agenda.js";
import { SEND_EMAIL_JOB } from "../constants/jobs.js";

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

const connectTransporter = async () => {
	const nextTransporter = createTransporter();
	await nextTransporter.verify();
	transporter = nextTransporter;
	return transporter;
};

export const initEmailService = async () => {
	try {
		await connectTransporter();
		console.log(
			`Email service connected: ${APP_CONFIG.EMAIL_HOST}:${APP_CONFIG.EMAIL_PORT} secure=${APP_CONFIG.EMAIL_SECURE}`
		);
	} catch (error) {
		transporter = undefined;
		console.error(
			`Email service unavailable on startup. Jobs will retry automatically when SMTP is reachable again: ${error.message}`
		);
	}

	return transporter;
};

export const sendEmailDirect = async ({ to, subject, html }) => {
	await connectTransporter();

	const mailOptions = {
		from: APP_CONFIG.EMAIL_FROM,
		to: Array.isArray(to) ? to.join(", ") : to,
		subject,
		html,
	};

	try {
		const info = await transporter.sendMail(mailOptions);
		console.log(
			`Email sent to ${mailOptions.to}. Message ID: ${info.messageId}`
		);
		return info;
	} catch (error) {
		transporter = undefined;
		console.error("Error sending email:", error);
		throw error;
	}
};

// Queue email work in Agenda so web requests don't block on SMTP.
export const sendEmail = async ({ to, subject, html }) => {
	try {
		const job = await getAgenda().now(SEND_EMAIL_JOB, {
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
