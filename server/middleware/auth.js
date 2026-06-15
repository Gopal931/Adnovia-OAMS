import User from "../models/User.js";
import { APP_CONFIG } from "../config/env.js";
import { decodeJWTToken } from "../utils/decodedJwt.js";
import { rolesValues } from "../constants/index.js";
import { generateAccessToken } from "../controllers/auth.controller.js";

const ErrorMessages = {
	NO_TOKEN: "No token provided",
	INVALID_TOKEN: "Invalid token",
	USER_NOT_FOUND: "User not found",
	ACCOUNT_DISABLED: "Your account has been disabled. Please contact support.",
};

export const checkLogin = async (req, res, next) => {
	try {
		// Try to get token from cookies first, then fallback to Authorization header for backward compatibility
		const token =
			req.cookies.token ||
			req.header("Authorization")?.replace("Bearer ", "");

		if (!token) {
			throw new Error(ErrorMessages.NO_TOKEN);
		}

		const decoded = decodeJWTToken(token, APP_CONFIG.ACCESS_TOKEN_SECRET);
		if (!decoded.verified) {
			throw new Error(ErrorMessages.INVALID_TOKEN);
		}

		const user = await User.findById(decoded.userId);

		if (!user) {
			throw new Error(ErrorMessages.USER_NOT_FOUND);
		}

		if (user.status !== 1) {
			throw new Error(ErrorMessages.ACCOUNT_DISABLED);
		}

		req.user = user;
		const newToken = await generateAccessToken(user);
		res.cookie("token", newToken, {
			httpOnly: true,
			secure: APP_CONFIG.isProduction || APP_CONFIG.isTest,
			sameSite: "lax",
			maxAge: APP_CONFIG.ACCESS_TOKEN_EXPIRE_TIME * 1000,
		});
		next();
	} catch (error) {
		res.status(401).json({
			error: "Unauthorized",
			message: error.message,
		});
		if (error.message !== ErrorMessages.NO_TOKEN) {
			console.error(error);
		}
	}
};

export const checkIsAdmin = (req, res, next) => {
	try {
		if (!req.user) {
			return res
				.status(401)
				.json({ message: "Authentication required." });
		}

		if (req.user.role !== rolesValues.Admin) {
			return res.status(403).json({
				message: "Access denied. You are not Authorized.",
			});
		}

		next();
	} catch (error) {
		console.error("Error in checkIsAdmin middleware: ", error.message);
		res.status(500).json({
			message: "Server error while checking is admin or not.",
		});
	}
};

export const checkHasPermission = (...requiredPermissions) => {
	return (req, res, next) => {
		try {
			if (!req.user) {
				return res
					.status(401)
					.json({ message: "Authentication required." });
			}

			// Admin has all access
			if (req.user.role === rolesValues.Admin) {
				return next();
			}

			// Check if user has at least one of the required permissions
			const userPermissions = req.user.permissions ?? [];
			const hasPermission = requiredPermissions.some(p =>
				userPermissions.includes(p)
			);

			if (!hasPermission) {
				return res.status(403).json({
					message: "Access denied. You are not Authorized.",
				});
			}

			next();
		} catch (error) {
			console.error(
				"Error in checkHasPermission middleware:",
				error.message
			);
			res.status(500).json({
				message: "Server error while checking permissions.",
			});
		}
	};
};
