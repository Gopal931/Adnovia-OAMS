import User from "../models/User.js";
import { generatePassword, generateEncPassword } from "../utils/encryption.js";
import { sendEmail } from "../services/emaiService.js";
import { APP_CONFIG } from "../config/env.js";
import { newUserWelcomeTemplate } from "../utils/emailTemplates.js";
import { rolesValuesNumToStr } from "../constants/index.js";

export const createUser = async (req, res) => {
	try {
		const { firstName, lastName, email, role, mobile, countryCode } = req.body;

		if (!firstName || !email || !mobile || !countryCode) {
			return res.status(400).json({
				message:
					"firstName, email, mobile, and countryCode are required",
			});
		}

		if (!rolesValuesNumToStr[role]) {
			return res.status(400).json({ message: "Invalid role" });
		}

		const alreadyExists = await User.findOne({ email });
		if (alreadyExists) {
			return res.status(400).json({ message: "User already exists" });
		}

		const password = generatePassword(8);
		const hashedPassword = generateEncPassword(password);

		const user = new User({
			firstName,
			lastName,
			mobile,
			email,
			countryCode,
			password: hashedPassword,
			role,
		});
		await user.save();

		console.log(`queueing email to ${email}`);
		await sendEmail({
			to: email,
			subject: `Welcome to Codequotient OAMS App!`,
			html: newUserWelcomeTemplate(
				firstName,
				lastName,
				email,
				password,
				APP_CONFIG.FRONTEND_URL
			),
		});
		console.log(`email queued for ${email}`);

		const userObj = user.toObject();
		delete userObj.password;

		res.status(201).json(userObj);
	} catch (err) {
		console.error("createUser error:", err);

		if (err.name === "ValidationError") {
			return res.status(400).json({ message: err.message });
		}

		res.status(500).json({ message: "Failed to create user" });
	}
};
