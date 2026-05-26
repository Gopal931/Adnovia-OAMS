import jwt from "jsonwebtoken";
import { APP_CONFIG } from "../config/env.js";
import User from "../models/User.js";
import {
	checkIfPasswordIsValid,
	generateEncPassword,
} from "../utils/encryption.js";
import { rolesValues } from "../constants/index.js";
import crypto from "crypto";
import { userStatus } from "../constants/index.js";
import { sendEmail } from "../services/emaiService.js";
import { resetPasswordTemplate } from "../utils/emailTemplates.js";
import { verifyHCaptcha } from "../utils/verifyHCaptcha.js";

export const generateAccessToken = async user => {
	const payloadData = {
		email: user.email,
		role: user.role,
		permissions: user.permissions,
		userId: user._id,
	};
	const token = jwt.sign(payloadData, APP_CONFIG.ACCESS_TOKEN_SECRET, {
		expiresIn: APP_CONFIG.ACCESS_TOKEN_EXPIRE_TIME,
	});
	return token;
};

export const loginUser = async (req, res) => {
	try {
		const { email, password } = req.body;

		const user = await User.findOne({ email }).select("+password");
		if (!user) {
			return res.status(400).json({
				message: "Invalid credentials",
			});
		}

		const isMatch = checkIfPasswordIsValid(password, user.password);
		if (!isMatch) {
			return res.status(400).json({
				message: "Invalid credentials",
			});
		}

		if (user.status !== userStatus.Active) {
			return res.status(400).json({
				message: "Your account is disabled. Please contact support.",
			});
		}

		const token = await generateAccessToken(user);

		// Set HTTP-only cookie
		res.cookie("token", token, {
			httpOnly: true,
			secure: APP_CONFIG.isProduction || APP_CONFIG.isTest,
			sameSite: "lax",
			maxAge: APP_CONFIG.ACCESS_TOKEN_EXPIRE_TIME * 1000,
		});

		return res.status(200).json({
			user: {
				id: user._id,
				email: user.email,
				role: user.role,
				permissions: user.permissions,
				isSetPassword: user.isSetPassword,
			},
		});
	} catch (error) {
		console.error("Error logging in:", error);
		return res
			.status(500)
			.json({ message: error.message ?? "Something went wrong" });
	}
};

export const updatePassword = async (req, res) => {
	try {
		const user = req.user;
		const { password: newPassword } = req.body;

		if (!user || !newPassword) {
			return res.status(400).json({ message: "Invalid request" });
		}

		const foundUser = await User.findById(user._id).select("+password");
		if (!foundUser) {
			return res.status(404).json({ message: "User not found" });
		}
		const isSamePassword = checkIfPasswordIsValid(
			newPassword,
			foundUser.password
		);
		if (isSamePassword) {
			return res.status(400).json({
				message:
					"New password cannot be the same as the previous password",
			});
		}
		const hashedNewPassword = generateEncPassword(newPassword);
		foundUser.isSetPassword = true;
		foundUser.password = hashedNewPassword;
		await foundUser.save();
		req.user.isSetPassword = true;

		return res.status(200).json({ message: "Password reset successful" });
	} catch (error) {
		console.error("Error resetting password:", error);
		return res.status(500).json({ message: "Internal server error" });
	}
};

export const logout = async (req, res) => {
	try {
		res.clearCookie("token", {
			httpOnly: true,
			secure: APP_CONFIG.isProduction || APP_CONFIG.isTest,
			sameSite: "lax",
		});
		res.status(200).json({ message: "Logged out successfully" });
	} catch (error) {
		console.error("Error logging out:", error);
		res.status(500).json({ message: "Failed to logout" });
	}
};

export const sessionInfo = async (req, res) => {
	try {
		const user = req.user;
		console.log(user);

		let isUnauthorized = undefined;

		const allowedRoles = Object.values(rolesValues);

		if (!allowedRoles.includes(user.role)) {
			isUnauthorized = true;
		}

		res.json({
			_id: user._id,
			email: user.email,
			mobile: user.mobile,
			firstName: user.firstName,
			lastName: user.lastName,
			role: user.role,
			permissions: user.permissions,
			profileStatus: user.status,
			isUnauthorized: isUnauthorized,
			isSetPassword: user.isSetPassword,
		});

		if ("lastActiveTime" in user) {
			user.lastActiveTime = new Date();
			await user.save({ timestamps: false });
		}
	} catch (error) {
		res.status(400).json({ error: error.message });
	}
};

export const forgotPassword = async (req, res) => {
	try {
		const { email, captchaToken } = req.body;

		if (!email) {
			return res.status(400).json({ message: "Email is required" });
		}
		if (!captchaToken) {
			return res.status(400).json({
				message: "Captcha Token Not Found",
			});
		}
		const isCaptchaValid = await verifyHCaptcha(captchaToken);

		if (!isCaptchaValid) {
			return res.status(400).json({
				message: "Invalid captcha",
			});
		}
		const user = await User.findOne({ email });
		if (!user) {
			return res.status(404).json({ message: "User not found" });
		}

		if (user.status !== userStatus.Active) {
			return res.status(423).json({
				message:
					"Your profile has been disabled. Please contact support.",
			});
		}

		const token = crypto.randomBytes(30).toString("hex");
		user.resetPasswordToken = token;
		user.resetPasswordExpires = new Date(Date.now() + 3600000);
		await user.save();

		const resetLink = `${APP_CONFIG.FRONTEND_URL}/reset-password/${token}`;
		console.log(resetLink);

		await sendEmail({
			to: email,
			subject: "Reset Your Password",
			html: await resetPasswordTemplate(user.firstName, resetLink),
		});

		res.status(200).json({
			message: "Password reset link sent to your email",
		});
	} catch (error) {
		console.error("Error sending reset password email:", error);
		res.status(500).json({ message: "Failed to send reset link" });
	}
};

export const resetPassword = async (req, res) => {
	try {
		const { token } = req.params;
		const { password } = req.body;

		if (!token || !password) {
			return res.status(400).json({ message: "Invalid request" });
		}

		const user = await User.findOne({
			resetPasswordToken: token,
			resetPasswordExpires: { $gt: Date.now() },
		}).select("+password");

		if (!user) {
			return res.status(400).json({
				message: "Reset link is invalid or expired",
			});
		}

		const isSamePassword = checkIfPasswordIsValid(password, user.password);

		if (isSamePassword) {
			return res.status(400).json({
				message: "New password cannot be the same as old password",
			});
		}

		user.password = generateEncPassword(password);

		user.resetPasswordExpires = new Date(0);

		await user.save();

		return res.status(200).json({
			message: "Password reset successfully",
		});
	} catch (error) {
		console.error("Reset password error:", error);
		return res.status(500).json({
			message: "Failed to reset password",
		});
	}
};

export const validateResetToken = async (req, res) => {
	try {
		const { token } = req.params;

		if (!token) {
			return res.status(400).json({ message: "Token is required" });
		}

		const user = await User.findOne({ resetPasswordToken: token });

		if (!user) {
			return res.status(400).json({
				message: "Reset link is invalid",
			});
		}

		if (user.resetPasswordExpires.getTime() === 0) {
			return res.status(400).json({
				message: "This reset link has already been used",
			});
		}

		if (user.resetPasswordExpires < Date.now()) {
			return res.status(400).json({
				message: "Reset link has expired",
			});
		}

		return res.status(200).json({ message: "Token is valid" });
	} catch (error) {
		console.error("Validate reset token error:", error);
		return res.status(500).json({ message: "Failed to validate token" });
	}
};
