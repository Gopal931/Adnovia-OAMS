import mongoose from "mongoose";

import { Campaign } from "../models/Campaign.js";
import User from "../models/User.js";
import { rolesValues, userStatus } from "../constants/index.js";

const campaignTypeValues = ["Bootcamp", "Admission"];
const campaignStatusValues = ["Active", "Inactive"];

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateCampaignPayload = ({
	campaignName,
	campaignType,
	campaignStatus,
	assignedToCaller,
	leadCount,
	bootcampCampaignMetaData,
}) => {
	if (!campaignName || !campaignType || !campaignStatus) {
		return "campaignName, campaignType, and campaignStatus are required";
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
		select: "firstName lastName email",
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

		const updatedCampaign = await populateCampaign(
			Campaign.findByIdAndUpdate(id, buildCampaignPayload(req.body), {
				new: true,
				runValidators: true,
			})
		);

		if (!updatedCampaign) {
			return res.status(404).json({ message: "Campaign not found" });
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
		const { page = 1, limit = 10, search = "" } = req.query;
		const normalizedSearch = String(search).trim();
		const numericPage = Number(page);
		const numericLimit = Number(limit);
		const query = {};

		if (normalizedSearch) {
			const escapedSearch = escapeRegex(normalizedSearch);

			query.$or = [
				{ campaignName: { $regex: escapedSearch, $options: "i" } },
				{
					campaignDescription: {
						$regex: escapedSearch,
						$options: "i",
					},
				},
				{ campaignType: { $regex: escapedSearch, $options: "i" } },
				{ campaignStatus: { $regex: escapedSearch, $options: "i" } },
				{
					$expr: {
						$regexMatch: {
							input: {
								$dateToString: {
									format: "%d %b %Y",
									date: "$createdAt",
								},
							},
							regex: escapedSearch,
							options: "i",
						},
					},
				},
			];
		}

		const campaigns = await populateCampaign(
			Campaign.find(query)
				.sort({ createdAt: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit)
		);

		const total = await Campaign.countDocuments(query);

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
