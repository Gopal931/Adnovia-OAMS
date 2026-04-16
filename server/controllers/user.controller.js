import User from "../models/User.js";
import { generatePassword, generateEncPassword } from "../utils/encryption.js";
import { sendEmail } from "../services/emaiService.js";
import { APP_CONFIG } from "../config/env.js";
import { newUserWelcomeTemplate } from "../utils/emailTemplates.js";
import {
	rolesValues,
	rolesValuesNumToStr,
	userStatus,
} from "../constants/index.js";

const validateUserPayload = ({
	firstName,
	email,
	mobile,
	countryCode,
	role,
}) => {
	if (!firstName || !email || !mobile || !countryCode) {
		return "firstName, email, mobile, and countryCode are required";
	}

	if (!rolesValuesNumToStr[role]) {
		return "Invalid role";
	}

	return null;
};

export const createUser = async (req, res) => {
	try {
		const { firstName, lastName, email, role, mobile, countryCode } =
			req.body;

		const validationError = validateUserPayload(req.body);
		if (validationError) {
			return res.status(400).json({ message: validationError });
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
			createdBy: req.user._id,
		});
		await user.save();

		console.log(`queueing email to ${email}`);
		sendEmail({
			to: email,
			subject: `Welcome to Codequotient OAMS App!`,
			html: await newUserWelcomeTemplate(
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

export const updateUser = async (req, res) => {
	try {
		const { id } = req.params;
		const { firstName, lastName, email, role, mobile, countryCode } =
			req.body;

		const validationError = validateUserPayload(req.body);
		if (validationError) {
			return res.status(400).json({ message: validationError });
		}

		const existingUser = await User.findOne({
			email,
			_id: { $ne: id },
		});
		if (existingUser) {
			return res.status(400).json({ message: "User already exists" });
		}

		const updatedUser = await User.findOneAndUpdate(
			{
				_id: id,
				status: { $ne: userStatus.Deleted },
			},
			{
				firstName,
				lastName,
				email,
				role,
				mobile,
				countryCode,
			},
			{
				new: true,
				runValidators: true,
			}
		).select("-password");

		if (!updatedUser) {
			return res.status(404).json({ message: "User not found" });
		}

		res.status(200).json({
			success: true,
			data: updatedUser,
			message: "User updated successfully",
		});
	} catch (err) {
		console.error("updateUser error:", err);

		if (err.name === "ValidationError") {
			return res.status(400).json({ message: err.message });
		}

		res.status(500).json({ message: "Failed to update user" });
	}
};

export const getUsers = async (req, res) => {
	try {
		const { page = 1, limit = 10, search = "" } = req.query;
		const normalizedSearch = String(search).trim();

		const query = {
			status: { $ne: userStatus.Deleted },
			role: { $ne: rolesValues.Admin },
		};

		if (normalizedSearch) {
			const escapedSearch = normalizedSearch.replace(
				/[.*+?^${}()|[\]\\]/g,
				"\\$&"
			);
			const digitsOnlySearch = normalizedSearch.replace(/\D/g, "");

			query.$or = [
				{ firstName: { $regex: escapedSearch, $options: "i" } },
				{ lastName: { $regex: escapedSearch, $options: "i" } },
				{ email: { $regex: escapedSearch, $options: "i" } },
				{ mobile: { $regex: escapedSearch, $options: "i" } },
				{
					$expr: {
						$regexMatch: {
							input: {
								$trim: {
									input: {
										$concat: [
											"$firstName",
											" ",
											{ $ifNull: ["$lastName", ""] },
										],
									},
								},
							},
							regex: escapedSearch,
							options: "i",
						},
					},
				},
			];

			if (digitsOnlySearch) {
				query.$or.push({
					$expr: {
						$regexMatch: {
							input: {
								$concat: [
									{
										$replaceAll: {
											input: "$countryCode",
											find: "+",
											replacement: "",
										},
									},
									"$mobile",
								],
							},
							regex: digitsOnlySearch,
							options: "i",
						},
					},
				});
			}
		}

		const users = await User.find(query)
			// .select("-password")
			.select(
				"_id firstName lastName email countryCode mobile role status"
			)
			.sort({ createdAt: -1 })
			.skip((page - 1) * limit)
			.limit(Number(limit));

		const total = await User.countDocuments(query);

		res.status(200).json({
			success: true,
			data: users,
			pagination: {
				total,
				page: Number(page),
				pages: Math.ceil(total / limit),
			},
		});
	} catch (error) {
		console.error(error);

		res.status(500).json({
			success: false,
			message: "Failed to fetch users",
		});
	}
};

export const updateUserStatus = async (req, res) => {
	try {
		const { id } = req.params;
		const { status } = req.body;

		if (![userStatus.Active, userStatus.Inactive].includes(status)) {
			return res.status(400).json({ message: "Invalid status" });
		}

		const user = await User.findOneAndUpdate(
			{
				_id: id,
				status: { $ne: userStatus.Deleted },
			},
			{ status },
			{ new: true }
		).select("-password");

		if (!user) {
			return res.status(404).json({ message: "User not found" });
		}

		res.status(200).json({
			success: true,
			data: user,
			message: "User status updated successfully",
		});
	} catch (error) {
		console.error("updateUserStatus error:", error);
		res.status(500).json({ message: "Failed to update user status" });
	}
};

export const deleteUser = async (req, res) => {
	try {
		const { id } = req.params;
		const user = await User.findOne({
			_id: id,
			status: { $ne: userStatus.Deleted },
		});

		if (!user) {
			return res.status(404).json({ message: "User not found" });
		}

		user.status = userStatus.Deleted;
		user.email = `${user.email}_deleted_${Date.now()}`;
		await user.save();

		const userObj = user.toObject();
		delete userObj.password;

		res.status(200).json({
			success: true,
			data: userObj,
			message: "User deleted successfully",
		});
	} catch (error) {
		console.error("deleteUser error:", error);
		res.status(500).json({ message: "Failed to delete user" });
	}
};
