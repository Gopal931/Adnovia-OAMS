import mongoose from "mongoose";

import { Campaign } from "../models/Campaign.js";
import User from "../models/User.js";
import {
	rolesValues,
	userStatus,
	activityLogActions,
} from "../constants/index.js";
import { logActivity } from "../utils/activityLog.js";
import { Lead } from "../models/Lead.js";

const campaignTypeValues = ["Bootcamp", "Admission"];
const campaignStatusValues = ["Active", "Inactive"];

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateCampaignPayload = ({
	campaignName,
	campaignDescription,
	campaignType,
	campaignStatus,
	assignedToCaller,
	leadCount,
	bootcampCampaignMetaData,
}) => {
	if (!campaignName || !campaignType || !campaignStatus) {
		return "campaignName, campaignType, and campaignStatus are required";
	}

	if (campaignName.trim().length > 100) {
		return "Campaign name cannot exceed 100 characters";
	}

	if (campaignDescription && campaignDescription.trim().length > 500) {
		return "Description cannot exceed 500 characters";
	}

	if (!campaignTypeValues.includes(campaignType)) {
		return "Invalid campaign type";
	}

	if (!campaignStatusValues.includes(campaignStatus)) {
		return "Invalid campaign status";
	}

	if (assignedToCaller && !Array.isArray(assignedToCaller)) {
		return "assignedToCaller must be an array";
	}

	if (
		leadCount !== undefined &&
		(!Number.isFinite(Number(leadCount)) || Number(leadCount) < 0)
	) {
		return "leadCount must be a non-negative number";
	}

	if (campaignType === "Bootcamp") {
		if (!bootcampCampaignMetaData?.dateOfCertification) {
			return "dateOfCertification is required for bootcamp campaign";
		}

		if (
			Number.isNaN(
				new Date(bootcampCampaignMetaData.dateOfCertification).getTime()
			)
		) {
			return "Invalid dateOfCertification";
		}
	}

	return null;
};

const validateAssignedCallers = async assignedToCaller => {
	if (!assignedToCaller?.length) {
		return null;
	}

	const uniqueCallerIds = [...new Set(assignedToCaller)];
	const areValidObjectIds = uniqueCallerIds.every(id =>
		mongoose.Types.ObjectId.isValid(id)
	);

	if (!areValidObjectIds) {
		return "Assigned callers contain invalid user ids";
	}

	const callers = await User.find({
		_id: { $in: uniqueCallerIds },
		role: rolesValues.Caller,
		status: userStatus.Active,
	}).select("_id");

	if (callers.length !== uniqueCallerIds.length) {
		return "Assigned callers must be active caller users";
	}

	return null;
};

const buildCampaignPayload = (body, createdBy) => ({
	campaignName: body.campaignName.trim(),
	campaignDescription: body.campaignDescription?.trim() ?? "",
	campaignType: body.campaignType.trim(),
	campaignStatus: body.campaignStatus.trim(),
	assignedToCaller: body.assignedToCaller ?? [],
	leadCount: body.leadCount !== undefined ? Number(body.leadCount) : 0,
	bootcampCampaignMetaData:
		body.campaignType?.trim() === "Bootcamp"
			? body.bootcampCampaignMetaData
			: undefined,
	addmisionCampignMetaData: body.addmisionCampignMetaData,
	metaData: body.metaData,
	...(createdBy ? { createdBy } : {}),
});

const populateCampaign = query =>
	query.populate({
		path: "assignedToCaller",
		select: "firstName lastName email mobile countryCode",
	});

export const createCampaign = async (req, res) => {
	try {
		const validationError = validateCampaignPayload(req.body);
		if (validationError) {
			return res.status(400).json({ message: validationError });
		}

		const assignedCallerError = await validateAssignedCallers(
			req.body.assignedToCaller
		);
		if (assignedCallerError) {
			return res.status(400).json({ message: assignedCallerError });
		}

		const existingCampaign = await Campaign.findOne({
			campaignName: {
				$regex: `^${escapeRegex(req.body.campaignName.trim())}$`,
				$options: "i",
			},
		});
		if (existingCampaign) {
			return res.status(400).json({ message: "Campaign already exists" });
		}

		const campaign = await Campaign.create(
			buildCampaignPayload(req.body, req.user._id)
		);

		const populatedCampaign = await populateCampaign(
			Campaign.findById(campaign._id)
		);

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.CAMPAIGN_CREATED,
			summary: `Campaign "${campaign.campaignName}" created`,
			campaignId: campaign._id,
			metadata: {
				campaignType: campaign.campaignType,
				campaignStatus: campaign.campaignStatus,
				assignedCallers: (populatedCampaign.assignedToCaller || []).map(
					caller => ({
						id: caller._id,
						name: `${caller.firstName} ${caller.lastName}`,
						email: caller.email,
					})
				),
				totalCallers: populatedCampaign.assignedToCaller?.length || 0,
			},
		});

		res.status(201).json(populatedCampaign);
	} catch (err) {
		console.error("createCampaign error:", err);

		if (err.name === "ValidationError") {
			return res.status(400).json({ message: err.message });
		}

		res.status(500).json({ message: "Failed to create campaign" });
	}
};

export const updateCampaign = async (req, res) => {
	try {
		const { id } = req.params;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const validationError = validateCampaignPayload(req.body);
		if (validationError) {
			return res.status(400).json({ message: validationError });
		}

		const assignedCallerError = await validateAssignedCallers(
			req.body.assignedToCaller
		);
		if (assignedCallerError) {
			return res.status(400).json({ message: assignedCallerError });
		}

		const existingCampaign = await Campaign.findOne({
			_id: { $ne: id },
			campaignName: {
				$regex: `^${escapeRegex(req.body.campaignName.trim())}$`,
				$options: "i",
			},
		});
		if (existingCampaign) {
			return res.status(400).json({ message: "Campaign already exists" });
		}
		const oldCampaign = await Campaign.findById(id).select(
			"campaignName campaignDescription campaignType campaignStatus assignedToCaller bootcampCampaignMetaData"
		);
		if (!oldCampaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}

		const updatedCampaign = await populateCampaign(
			Campaign.findByIdAndUpdate(id, buildCampaignPayload(req.body), {
				new: true,
				runValidators: true,
			})
		);

		if (!updatedCampaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}
		const changedFields = {};

		if (oldCampaign.campaignName !== req.body.campaignName?.trim())
			changedFields.campaignName = {
				from: oldCampaign.campaignName,
				to: req.body.campaignName.trim(),
			};

		if (
			oldCampaign.campaignDescription !==
			req.body.campaignDescription?.trim()
		)
			changedFields.campaignDescription = {
				from: oldCampaign.campaignDescription,
				to: req.body.campaignDescription?.trim() ?? "",
			};

		if (oldCampaign.campaignType !== req.body.campaignType?.trim())
			changedFields.campaignType = {
				from: oldCampaign.campaignType,
				to: req.body.campaignType.trim(),
			};

		if (oldCampaign.campaignStatus !== req.body.campaignStatus?.trim())
			changedFields.campaignStatus = {
				from: oldCampaign.campaignStatus,
				to: req.body.campaignStatus.trim(),
			};

		if (req.body.campaignType?.trim() === "Bootcamp") {
			const oldDate = oldCampaign.bootcampCampaignMetaData
				?.dateOfCertification
				? new Date(
						oldCampaign.bootcampCampaignMetaData.dateOfCertification
					)
						.toISOString()
						.slice(0, 10)
				: null;

			const newDate = req.body.bootcampCampaignMetaData
				?.dateOfCertification
				? new Date(
						req.body.bootcampCampaignMetaData.dateOfCertification
					)
						.toISOString()
						.slice(0, 10)
				: null;

			if (oldDate !== newDate) {
				changedFields.dateOfCertification = {
					from: oldDate,
					to: newDate,
				};
			}
		}

		const oldCallerIds = oldCampaign.assignedToCaller.map(id =>
			id.toString()
		);
		const newCallerIds = (req.body.assignedToCaller ?? []).map(id =>
			id.toString()
		);
		const addedIds = newCallerIds.filter(id => !oldCallerIds.includes(id));
		const removedIds = oldCallerIds.filter(
			id => !newCallerIds.includes(id)
		);

		const [addedRaw, removedRaw] = await Promise.all([
			addedIds.length > 0
				? User.find({ _id: { $in: addedIds } }).select(
						"firstName lastName email"
					)
				: [],
			removedIds.length > 0
				? User.find({ _id: { $in: removedIds } }).select(
						"firstName lastName email"
					)
				: [],
		]);

		const addedCallers = addedRaw.map(user => ({
			id: user._id,
			name: `${user.firstName} ${user.lastName}`,
			email: user.email,
		}));

		const removedCallers = removedRaw.map(user => ({
			id: user._id,
			name: `${user.firstName} ${user.lastName}`,
			email: user.email,
		}));

		const nothingChanged =
			Object.keys(changedFields).length === 0 &&
			addedIds.length === 0 &&
			removedIds.length === 0;

		if (!nothingChanged) {
			await logActivity({
				createdBy: req.user,
				action: activityLogActions.CAMPAIGN_UPDATED,
				summary: `Campaign "${updatedCampaign.campaignName}" updated`,
				campaignId: updatedCampaign._id,
				metadata: {
					changedFields,
					addedCallers,
					removedCallers,
				},
			});
		}

		res.status(200).json({
			success: true,
			data: updatedCampaign,
			message: "Campaign updated successfully",
		});
	} catch (err) {
		console.error("updateCampaign error:", err);

		if (err.name === "ValidationError") {
			return res.status(400).json({ message: err.message });
		}

		res.status(500).json({ message: "Failed to update campaign" });
	}
};

export const getCampaigns = async (req, res) => {
	try {
		const {
			page = 1,
			limit = 10,
			search = "",
			status = "",
			type = "",
			startDate = "",
			endDate = "",
		} = req.query;
		const normalizedSearch = String(search).trim();
		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(100, Math.max(1, Number(limit) || 10));
		const query = {};
		if (req.user.role === rolesValues.Caller) {
			query.assignedToCaller = { $in: [req.user._id] };
			query.campaignStatus = "Active";
		}

		if (normalizedSearch) {
			const escapedSearch = escapeRegex(normalizedSearch);
			query.campaignName = { $regex: escapedSearch, $options: "i" };
		}

		if (req.user.role === rolesValues.Caller) {
			query.assignedToCaller = { $in: [req.user._id] };
			query.campaignStatus = "Active";

			if (type) query.campaignType = type;
			if (startDate || endDate) {
				query.createdAt = {};
				if (startDate) query.createdAt.$gte = new Date(startDate);
				if (endDate)
					query.createdAt.$lte = new Date(
						new Date(endDate).setHours(23, 59, 59, 999)
					);
			}
		} else {
			if (status) query.campaignStatus = status;
			if (type) query.campaignType = type;
			if (startDate || endDate) {
				query.createdAt = {};
				if (startDate) query.createdAt.$gte = new Date(startDate);
				if (endDate)
					query.createdAt.$lte = new Date(
						new Date(endDate).setHours(23, 59, 59, 999)
					);
			}
		}
		const campaigns = await Campaign.aggregate([
			{ $match: query },
			{ $sort: { createdAt: -1 } },
			{ $skip: (numericPage - 1) * numericLimit },
			{ $limit: numericLimit },
			{
				$lookup: {
					from: "users",
					localField: "assignedToCaller",
					foreignField: "_id",
					as: "callerDetails",
				},
			},
			{
				$addFields: {
					callerCount: {
						$size: {
							$filter: {
								input: "$callerDetails",
								as: "caller",
								cond: {
									$ne: [
										"$$caller.status",
										userStatus.Deleted,
									],
								},
							},
						},
					},
				},
			},
			{
				$project: {
					assignedToCaller: 0,
					callerDetails: 0,
				},
			},
		]);

		const total = await Campaign.countDocuments(query);
		if (req.user.role === rolesValues.Caller) {
			const campaignsWithCount = await Promise.all(
				campaigns.map(async campaign => {
					const assignedLeadCount = await Lead.countDocuments({
						campaignId: campaign._id,
						assignedCaller: req.user._id,
						isDeleted: { $ne: true },
					});
					return {
						_id: campaign._id,
						campaignName: campaign.campaignName,
						campaignDescription: campaign.campaignDescription,
						campaignType: campaign.campaignType,
						campaignStatus: campaign.campaignStatus,
						createdAt: campaign.createdAt,
						assignedLeadCount,
					};
				})
			);
			return res.status(200).json({
				success: true,
				data: campaignsWithCount,
				pagination: {
					total,
					page: numericPage,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		res.status(200).json({
			success: true,
			data: campaigns,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
			},
		});
	} catch (error) {
		console.error("getCampaigns error:", error);
		res.status(500).json({
			success: false,
			message: "Failed to fetch campaigns",
		});
	}
};

export const updateCampaignStatus = async (req, res) => {
	try {
		const { id } = req.params;
		const { campaignStatus } = req.body;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		if (!campaignStatusValues.includes(campaignStatus)) {
			return res.status(400).json({ message: "Invalid campaign status" });
		}

		const campaign = await populateCampaign(
			Campaign.findByIdAndUpdate(
				id,
				{ campaignStatus },
				{ new: true, runValidators: true }
			)
		);

		if (!campaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.CAMPAIGN_STATUS_CHANGED,
			summary: `Campaign status changed to ${campaignStatus}`,
			campaignId: campaign._id,
			metadata: {
				campaignStatus,
			},
		});

		res.status(200).json({
			success: true,
			data: campaign,
			message: "Campaign status updated successfully",
		});
	} catch (error) {
		console.error("updateCampaignStatus error:", error);
		res.status(500).json({ message: "Failed to update campaign status" });
	}
};

export const getCampaignById = async (req, res) => {
	try {
		const { id } = req.params;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const campaign = await populateCampaign(Campaign.findById(id));

		if (!campaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}

		if (req.user.role === rolesValues.Caller) {
			return res.status(200).json({
				success: true,
				data: {
					_id: campaign._id,
					campaignName: campaign.campaignName,
					campaignDescription: campaign.campaignDescription,
					campaignType: campaign.campaignType,
					campaignStatus: campaign.campaignStatus,
					createdAt: campaign.createdAt,
				},
			});
		}

		res.status(200).json({ success: true, data: campaign });
	} catch (err) {
		console.error("getCampaignById error:", err);
		res.status(500).json({ message: "Failed to fetch campaign" });
	}
};

export const updateCampaignCallers = async (req, res) => {
	try {
		const { id } = req.params;
		const { assignedToCaller } = req.body;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		if (!Array.isArray(assignedToCaller)) {
			return res
				.status(400)
				.json({ message: "assignedToCaller must be an array" });
		}

		const assignedCallerError =
			await validateAssignedCallers(assignedToCaller);
		if (assignedCallerError) {
			return res.status(400).json({ message: assignedCallerError });
		}
		const oldCampaign = await Campaign.findById(id).select(
			"assignedToCaller campaignName"
		);
		if (!oldCampaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}
		const campaign = await populateCampaign(
			Campaign.findByIdAndUpdate(
				id,
				{ assignedToCaller },
				{ new: true, runValidators: true }
			)
		);

		if (!campaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}
		const oldCallerIds = oldCampaign.assignedToCaller.map(id =>
			id.toString()
		);
		const newCallerIds = assignedToCaller.map(id => id.toString());
		const addedIds = newCallerIds.filter(id => !oldCallerIds.includes(id));
		const removedIds = oldCallerIds.filter(
			id => !newCallerIds.includes(id)
		);

		const [addedRaw, removedRaw] = await Promise.all([
			addedIds.length > 0
				? User.find({ _id: { $in: addedIds } }).select(
						"firstName lastName email"
					)
				: [],
			removedIds.length > 0
				? User.find({ _id: { $in: removedIds } }).select(
						"firstName lastName email"
					)
				: [],
		]);

		const addedCallers = addedRaw.map(user => ({
			id: user._id,
			name: `${user.firstName} ${user.lastName}`,
			email: user.email,
		}));

		const removedCallers = removedRaw.map(user => ({
			id: user._id,
			name: `${user.firstName} ${user.lastName}`,
			email: user.email,
		}));

		const nothingChanged = addedIds.length === 0 && removedIds.length === 0;

		if (!nothingChanged) {
			await logActivity({
				createdBy: req.user,
				action: activityLogActions.CAMPAIGN_CALLERS_UPDATED,
				summary: `Callers updated for "${oldCampaign.campaignName}" — ${addedIds.length} added, ${removedIds.length} removed`,
				campaignId: campaign._id,
				metadata: {
					addedCallers,
					removedCallers,
					addedCount: addedIds.length,
					removedCount: removedIds.length,
				},
			});
		}

		res.status(200).json({
			success: true,
			data: campaign,
			message: "Callers updated successfully",
		});
	} catch (err) {
		console.error("updateCampaignCallers error:", err);
		res.status(500).json({ message: "Failed to update callers" });
	}
};

export const getCampaignCallers = async (req, res) => {
	try {
		const { id } = req.params;
		const { page = 1, limit = 10, search = "", all = "false" } = req.query;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const campaign = await Campaign.findById(id).select(
			"campaignName assignedToCaller"
		);

		if (!campaign) {
			return res.status(404).json({ message: "Campaign not found" });
		}

		if (!campaign.assignedToCaller?.length) {
			return res.status(200).json({
				success: true,
				data: [],
				campaignName: campaign.campaignName,
				pagination: {
					total: 0,
					page: 1,
					limit: 10,
					pages: 0,
				},
			});
		}

		const fetchAll = all === "true";
		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(100, Math.max(1, Number(limit) || 10));
		const normalizedSearch = String(search).trim();

		const searchQuery = {
			_id: { $in: campaign.assignedToCaller },
			status: { $ne: userStatus.Deleted },
		};

		if (normalizedSearch) {
			const escapedSearch = normalizedSearch.replace(
				/[.*+?^${}()|[\]\\]/g,
				"\\$&"
			);

			searchQuery.$or = [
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
		}

		const baseQuery = User.find(searchQuery)
			.select("firstName lastName email countryCode mobile")
			.sort({ createdAt: -1 })
			.lean();

		if (!fetchAll) {
			baseQuery
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit);
		}

		const [callers, total] = await Promise.all([
			baseQuery,
			User.countDocuments(searchQuery),
		]);

		res.status(200).json({
			success: true,
			data: callers,
			campaignName: campaign.campaignName,
			pagination: fetchAll
				? null
				: {
						total,
						page: numericPage,
						limit: numericLimit,
						pages: Math.ceil(total / numericLimit),
					},
		});
	} catch (err) {
		console.error("getCampaignCallers error:", err);
		res.status(500).json({ message: "Failed to fetch campaign callers" });
	}
};
