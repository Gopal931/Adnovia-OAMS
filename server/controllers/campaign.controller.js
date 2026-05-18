import mongoose from "mongoose";

import { Campaign } from "../models/Campaign.js";
import { CallLogs } from "../models/CallLogs.js";
import User from "../models/User.js";
import {
	rolesValues,
	userStatus,
	activityLogActions,
	CONNECTED_CALL_STATUSES,
	NOT_CONNECTED_CALL_STATUSES,
	FOLLOW_UP_CALL_STATUSES,
	callingStatusValues,
	callingStatusNumToStr,
	HOT_LEAD_STATUSES,
	WARM_LEAD_STATUSES,
	COLD_LEAD_STATUSES,
} from "../constants/index.js";

import { logCampaignActivity } from "../utils/activityLog.js";
import { CampaignLead } from "../models/CampaignLead.js";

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

const getCampaignChanges = (oldCampaign, newData) => {
	const changedFields = {};

	if (oldCampaign.campaignName !== newData.campaignName?.trim()) {
		changedFields.campaignName = {
			from: oldCampaign.campaignName,
			to: newData.campaignName.trim(),
		};
	}

	if (
		oldCampaign.campaignDescription !== newData.campaignDescription?.trim()
	) {
		changedFields.campaignDescription = {
			from: oldCampaign.campaignDescription,
			to: newData.campaignDescription?.trim() ?? "",
		};
	}

	if (oldCampaign.campaignType !== newData.campaignType?.trim()) {
		changedFields.campaignType = {
			from: oldCampaign.campaignType,
			to: newData.campaignType.trim(),
		};
	}

	if (oldCampaign.campaignStatus !== newData.campaignStatus?.trim()) {
		changedFields.campaignStatus = {
			from: oldCampaign.campaignStatus,
			to: newData.campaignStatus.trim(),
		};
	}

	if (newData.campaignType?.trim() === "Bootcamp") {
		const oldDate = oldCampaign.bootcampCampaignMetaData
			?.dateOfCertification
			? new Date(oldCampaign.bootcampCampaignMetaData.dateOfCertification)
					.toISOString()
					.slice(0, 10)
			: null;

		const newDate = newData.bootcampCampaignMetaData?.dateOfCertification
			? new Date(newData.bootcampCampaignMetaData.dateOfCertification)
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

	const oldCallerIds = oldCampaign.assignedToCaller.map(id => id.toString());
	const newCallerIds = (newData.assignedToCaller ?? []).map(id =>
		id.toString()
	);

	const addedIds = newCallerIds.filter(id => !oldCallerIds.includes(id));
	const removedIds = oldCallerIds.filter(id => !newCallerIds.includes(id));

	const nothingChanged =
		Object.keys(changedFields).length === 0 &&
		addedIds.length === 0 &&
		removedIds.length === 0;

	return { changedFields, addedIds, removedIds, nothingChanged };
};

export const createCampaign = async (req, res) => {
	try {
		console.log(req.body);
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

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.CAMPAIGN_CREATED,
			summary: `Campaign "${campaign.campaignName}" created`,
			campaignId: campaign._id,
			metadata: {
				campaignType: campaign.campaignType,
				campaignStatus: campaign.campaignStatus,
				assignedCallers: campaign.assignedToCaller ?? [],
				totalCallers: campaign.assignedToCaller?.length ?? 0,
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

		const { changedFields, addedIds, removedIds, nothingChanged } =
			getCampaignChanges(oldCampaign, req.body);

		if (!nothingChanged) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.CAMPAIGN_UPDATED,
				summary: `Campaign "${updatedCampaign.campaignName}" updated`,
				campaignId: updatedCampaign._id,
				metadata: {
					changedFields,
					addedCallers: addedIds,
					removedCallers: removedIds,
					addedCount: addedIds.length,
					removedCount: removedIds.length,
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
					const assignedLeadCount = await CampaignLead.countDocuments(
						{
							campaignId: campaign._id,
							assignedCaller: req.user._id,
							isRemoved: { $ne: true },
						}
					);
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

		const oldCampaign =
			await Campaign.findById(id).select("campaignStatus");

		if (!oldCampaign) {
			return res.status(404).json({ message: "Campaign not found" });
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

		const isChanged = oldCampaign.campaignStatus !== campaignStatus;

		if (isChanged) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.CAMPAIGN_STATUS_CHANGED,
				summary: `Campaign status changed to ${campaignStatus}`,
				campaignId: campaign._id,
				metadata: {
					from: oldCampaign.campaignStatus,
					to: campaignStatus,
				},
			});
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

		if (req.user.role === rolesValues.Caller) {
			const assignedLeadCount = await CampaignLead.countDocuments({
				campaignId: campaign._id,
				assignedCaller: req.user._id,
				isRemoved: { $ne: true },
			});
			return res.status(200).json({
				success: true,
				data: {
					_id: campaign._id,
					bootcampCampaignMetaData: campaign.bootcampCampaignMetaData,
					campaignName: campaign.campaignName,
					campaignDescription: campaign.campaignDescription,
					campaignType: campaign.campaignType,
					campaignStatus: campaign.campaignStatus,
					createdAt: campaign.createdAt,
					assignedLeadCount,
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
		console.log(assignedToCaller);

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

		const nothingChanged = addedIds.length === 0 && removedIds.length === 0;

		if (!nothingChanged) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.CAMPAIGN_CALLERS_UPDATED,
				summary: `Updated callers for campaign "${oldCampaign.campaignName}"`,
				campaignId: campaign._id,
				metadata: {
					addedCallers: addedIds,
					removedCallers: removedIds,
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
		console.log(req.query);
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

export const getCampaignStats = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid campaign id" });
        }

        const campaignObjectId = new mongoose.Types.ObjectId(id);
        const isAdmin = req.user.role === rolesValues.Admin;

        const campaignDoc = await Campaign.findById(id)
            .select("campaignName campaignDescription campaignType campaignStatus createdAt leadCount bootcampCampaignMetaData assignedToCaller")
            .lean();

        if (!campaignDoc) {
            return res.status(404).json({ message: "Campaign not found" });
		}
		
        if (!isAdmin) {
            const callerId = req.user._id;
            const baseQuery = {
                campaignId: campaignObjectId,
                assignedCaller: callerId,
                isRemoved: false,
            };

            const [
                newLeads,
                contactedLeads,
                followUpPending,
                notConnectedLeads,
                assignedLeadCount,
            ] = await Promise.all([
                CampaignLead.countDocuments({
                    ...baseQuery,
                    leadStatus: callingStatusValues.New,
                }),
                CampaignLead.countDocuments({
                    ...baseQuery,
                    leadStatus: { $in: CONNECTED_CALL_STATUSES },
                }),
                CampaignLead.countDocuments({
                    ...baseQuery,
                    leadStatus: { $in: FOLLOW_UP_CALL_STATUSES },
                }),
                CampaignLead.countDocuments({
                    ...baseQuery,
                    leadStatus: { $in: NOT_CONNECTED_CALL_STATUSES },
                }),
                CampaignLead.countDocuments(baseQuery),
            ]);

            return res.json({
                role: "caller",
                data: {
                    campaign: {
                        _id: campaignDoc._id,
                        campaignName: campaignDoc.campaignName,
                        campaignDescription: campaignDoc.campaignDescription,
                        campaignType: campaignDoc.campaignType,
                        campaignStatus: campaignDoc.campaignStatus,
                        createdAt: campaignDoc.createdAt,
                        bootcampCampaignMetaData: campaignDoc.bootcampCampaignMetaData,
                        assignedLeadCount,
                    },
                    newLeads,
                    contactedLeads,
                    followUpPending,
                    notConnectedLeads,
                },
            });
        }
        const baseMatch = { campaignId: campaignObjectId, isRemoved: false };

        const [statusData, stageData, topPerformers, callLogStats] =
            await Promise.all([
                CampaignLead.aggregate([
                    { $match: baseMatch },
                    { $group: { _id: "$leadStatus", count: { $sum: 1 } } },
                ]),
                CampaignLead.aggregate([
                    { $match: baseMatch },
                    { $group: { _id: "$stage", count: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                ]),
                CallLogs.aggregate([
                    {
                        $lookup: {
                            from: "campaignleads",
                            localField: "campaignLeadId",
                            foreignField: "_id",
                            as: "lead",
                        },
                    },
                    { $unwind: "$lead" },
                    {
                        $match: {
                            "lead.campaignId": campaignObjectId,
                            "lead.isRemoved": false,
                        },
                    },
                    {
                        $group: {
                            _id: "$callerId",
                            calls: { $sum: 1 },
                            connected: {
                                $sum: {
                                    $cond: [{ $in: ["$leadStatusAfterCall", CONNECTED_CALL_STATUSES] }, 1, 0],
                                },
                            },
                            notConnected: {
                                $sum: {
                                    $cond: [{ $in: ["$leadStatusAfterCall", NOT_CONNECTED_CALL_STATUSES] }, 1, 0],
                                },
                            },
                        },
                    },
                    { $sort: { connected: -1 } },
                    { $limit: 5 },
                    {
                        $lookup: {
                            from: "users",
                            localField: "_id",
                            foreignField: "_id",
                            as: "caller",
                        },
                    },
                    { $unwind: { path: "$caller", preserveNullAndEmptyArrays: false } },
                    {
                        $project: {
                            calls: 1, connected: 1, notConnected: 1,
                            connectRate: {
                                $cond: [
                                    { $eq: ["$calls", 0] }, 0,
                                    { $round: [{ $multiply: [{ $divide: ["$connected", "$calls"] }, 100] }, 0] },
                                ],
                            },
                            "caller.firstName": 1,
                            "caller.lastName": 1,
                            "caller.email": 1,
                        },
                    },
                ]),
                CallLogs.aggregate([
                    {
                        $lookup: {
                            from: "campaignleads",
                            localField: "campaignLeadId",
                            foreignField: "_id",
                            as: "lead",
                        },
                    },
                    { $unwind: "$lead" },
                    {
                        $match: {
                            "lead.campaignId": campaignObjectId,
                            "lead.isRemoved": false,
                        },
                    },
                    {
                        $group: {
                            _id: null,
                            totalCalls: { $sum: 1 },
                            connected: {
                                $sum: {
                                    $cond: [{ $in: ["$leadStatusAfterCall", CONNECTED_CALL_STATUSES] }, 1, 0],
                                },
                            },
                            notConnected: {
                                $sum: {
                                    $cond: [{ $in: ["$leadStatusAfterCall", NOT_CONNECTED_CALL_STATUSES] }, 1, 0],
                                },
                            },
                        },
                    },
                ]),
            ]);

        const statusMap = {};
        statusData.forEach(({ _id, count }) => { statusMap[_id] = count; });
        const totalLeads = Object.values(statusMap).reduce((a, b) => a + b, 0);

        const callLog = callLogStats[0] ?? { totalCalls: 0, connected: 0, notConnected: 0 };
        const connectRate = callLog.totalCalls > 0
            ? Math.round((callLog.connected / callLog.totalCalls) * 100)
            : 0;

        const buildGroup = statuses => {
            const count = statuses.reduce((s, code) => s + (statusMap[code] || 0), 0);
            return {
                count,
                percentage: totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0,
                statuses: statuses
                    .map(code => ({ code, label: callingStatusNumToStr[code], count: statusMap[code] || 0 }))
                    .filter(s => s.count > 0),
            };
        };

        const stageLabels = {
            1: { label: "New Lead",    description: "Initial contact attempts" },
            2: { label: "In Progress", description: "Conversations in progress" },
            3: { label: "Qualified",   description: "Closing & enrolment" },
        };
        const stageMap = {};
        stageData.forEach(({ _id, count }) => { stageMap[_id] = count; });

        return res.json({
            role: "admin",
            data: {
                campaign: {
                    _id: campaignDoc._id,
                    campaignName: campaignDoc.campaignName,
                    campaignDescription: campaignDoc.campaignDescription,
                    campaignType: campaignDoc.campaignType,
                    campaignStatus: campaignDoc.campaignStatus,
                    createdAt: campaignDoc.createdAt,
                    leadCount: campaignDoc.leadCount,
                    bootcampCampaignMetaData: campaignDoc.bootcampCampaignMetaData,
                    assignedCallerCount: campaignDoc.assignedToCaller?.length ?? 0,
                },
                callStats: {
                    totalCalls: callLog.totalCalls,
                    connected: callLog.connected,
                    notConnected: callLog.notConnected,
                    connectRate,
                },
                topPerformers,
                leadIntentBreakdown: {
                    hot:  buildGroup(HOT_LEAD_STATUSES),
                    warm: buildGroup([...WARM_LEAD_STATUSES, ...FOLLOW_UP_CALL_STATUSES]),
                    cold: buildGroup([callingStatusValues.New, ...NOT_CONNECTED_CALL_STATUSES]),
                },
                leadsByStage: [1, 2, 3].map(stage => ({
                    stage,
                    ...stageLabels[stage],
                    count: stageMap[stage] || 0,
                    percentage: totalLeads > 0
                        ? Math.round(((stageMap[stage] || 0) / totalLeads) * 100)
                        : 0,
                })),
            },
        });

    } catch (err) {
        console.error("getCampaignStats error:", err);
        res.status(500).json({ message: err.message });
    }
};
