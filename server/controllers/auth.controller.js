import jwt from "jsonwebtoken";
import { APP_CONFIG } from "../config/env.js";
import User from "../models/User.js";
import {
	checkIfPasswordIsValid,
	generateEncPassword,
} from "../utils/encryption.js";
import { rolesValues } from "../constants/index.js";

export const generateAccessToken = async user => {
	const payloadData = {
		email: user.email,
		role: user.role,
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
