import mongoose from "mongoose";
import {
	leadActivityActions,
	leadActivityActionsNumToStr,
	activityLogActions,
	activityLogActionsNumToStr,
} from "../constants/index.js";
import { LeadActivity } from "../models/LeadActivity.js";
import { Lead } from "../models/Lead.js";
import User from "../models/User.js";
import { Campaign } from "../models/Campaign.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";
import { CampaignActivity } from "../models/CampaignActivity.js";

const getUserName = async id => {
	if (!id || !mongoose.Types.ObjectId.isValid(id)) return null;
	const user = await User.findById(id)
		.select("firstName lastName email mobile countryCode")
		.lean();
	if (!user) return null;
	const mobile = user.mobile
		? `+${(user.countryCode ?? "91").replace(/^\+/, "")} ${user.mobile}`
		: null;
	return {
		_id: user._id,
		name: `${user.firstName} ${user.lastName ?? ""}`.trim(),
		email: user.email ?? null,
		mobile,
	};
};

const mapLead = lead => ({
	_id: lead._id,
	name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
	studentMobile: lead.studentMobile ?? null,
	parentMobile: lead.parentMobile ?? null,
	whatsappNumber: lead.whatsappNumber ?? null,
});

const enrichLeadUploaded = async meta => ({
	totalCreated: meta?.totalCreated ?? 0,
	totalFailed: meta?.totalFailed ?? 0,
	isGlobal: !!meta?.isGlobal,
	uploadSessionId: meta?.uploadSessionId ?? null,
});

const enrichLeadUpdated = async meta => {
	const enriched = { ...(meta ?? {}) };
	if (enriched.changedFields?.assignedCaller) {
		const { from: fromId, to: toId } =
			enriched.changedFields.assignedCaller;
		const [fromUser, toUser] = await Promise.all([
			getUserName(fromId),
			getUserName(toId),
		]);
		enriched.changedFields = {
			...enriched.changedFields,
			assignedCaller: {
				from: fromUser?.name ?? null,
				to: toUser?.name ?? null,
			},
		};
	}
	return enriched;
};

const enrichLeadMoved = async meta => {
	const enriched = { ...(meta ?? {}) };
	if (
		enriched.campaignId &&
		mongoose.Types.ObjectId.isValid(enriched.campaignId)
	) {
		const campaign = await Campaign.findById(enriched.campaignId)
			.select("campaignName campaignStatus campaignType")
			.lean();
		if (campaign) {
			enriched.campaign = {
				_id: campaign._id,
				campaignName: campaign.campaignName,
				campaignStatus: campaign.campaignStatus,
				campaignType: campaign.campaignType,
			};
		}
	}
	return enriched;
};

const enrichLeadGloballyDeleted = async (meta, log) => {
	const enriched = { ...(meta ?? {}) };

	if (log?.leadId && mongoose.Types.ObjectId.isValid(String(log.leadId))) {
		const lead = await Lead.findById(log.leadId)
			.select(
				"firstName lastName studentMobile parentMobile whatsappNumber"
			)
			.lean();
		enriched.lead = lead
			? {
					_id: lead._id,
					name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
					studentMobile: lead.studentMobile ?? null,
					parentMobile: lead.parentMobile ?? null,
					whatsappNumber: lead.whatsappNumber ?? null,
				}
			: null;
	}

	const campaignIds = meta?.removedCampaignIds ?? [];
	if (campaignIds.length > 0) {
		const validIds = campaignIds.filter(id =>
			mongoose.Types.ObjectId.isValid(String(id))
		);
		const campaigns = await Campaign.find({ _id: { $in: validIds } })
			.select("campaignName campaignStatus campaignType")
			.lean();
		enriched.removedCampaigns = campaigns.map(c => ({
			_id: c._id,
			campaignName: c.campaignName,
			campaignStatus: c.campaignStatus,
			campaignType: c.campaignType,
		}));
	} else {
		enriched.removedCampaigns = [];
	}

	return enriched;
};

const ENRICHMENT_MAP = {
	[leadActivityActions.LEAD_UPLOADED]: enrichLeadUploaded,
	[leadActivityActions.LEAD_UPDATED]: enrichLeadUpdated,
	[leadActivityActions.LEAD_MOVED]: enrichLeadMoved,
	[leadActivityActions.LEAD_GLOBALLY_DELETED]: enrichLeadGloballyDeleted,
};

const stripMetadataForList = (action, metadata = {}) => {
	metadata = metadata ?? {};
	switch (action) {
		case leadActivityActions.LEAD_UPLOADED:
			return {
				totalCreated: Number(metadata.totalCreated ?? 0),
				totalFailed: Number(metadata.totalFailed ?? 0),
				isGlobal: !!metadata.isGlobal,
			};
		case leadActivityActions.LEAD_MOVED:
			return {
				totalMoved: Number(metadata.totalMoved ?? metadata.count ?? 0),
				totalSkipped: Number(metadata.totalSkipped ?? 0),
				campaignId: metadata.campaignId ?? null,
			};
		case leadActivityActions.LEAD_UPDATED:
			return {
				changedCount: metadata.changedFields
					? Object.keys(metadata.changedFields).length
					: 0,
			};
		case leadActivityActions.LEAD_GLOBALLY_DELETED:
			return {
				totalCampaignsRemoved: Number(
					metadata.totalCampaignsRemoved ?? 0
				),
			};
		default:
			return metadata;
	}
};

const stripCampaignMetadataForTimeline = (action, metadata = {}) => {
	metadata = metadata ?? {};
	switch (action) {
		case activityLogActions.LEAD_MOVED:
			return {};
		case activityLogActions.LEAD_CALLER_ASSIGNED:
			return { count: Number(metadata.count ?? 0) };
		case activityLogActions.LEAD_STAGE_CHANGED:
			return {
				count: Number(metadata.count ?? 0),
				changedStage: metadata.changedStage ?? null,
			};
		case activityLogActions.LEAD_UPDATED:
			return {
				changedCount: metadata.changedFields
					? Object.keys(metadata.changedFields).length
					: 0,
			};
		case activityLogActions.CALL_LOG_ADDED:
			return {
				hasRecording: !!metadata.hasRecording,
				leadStatusBefore: metadata.leadStatusBefore ?? null,
				leadStatusAfter: metadata.leadStatusAfter ?? null,
			};
		case activityLogActions.LEAD_DELETED:
		case activityLogActions.LEAD_BULK_DELETED:
		case activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN:
			return {};
		default:
			return {};
	}
};

const buildBaseQuery = ({
	leadId,
	action,
	createdBy,
	startDate,
	endDate,
	month,
	year,
} = {}) => {
	const query = {};

	if (leadId !== undefined) {
		if (!mongoose.Types.ObjectId.isValid(leadId)) return null;
		query.leadId = new mongoose.Types.ObjectId(leadId);
	}

	if (action && !isNaN(Number(action))) {
		query.action = Number(action);
	}

	if (createdBy && mongoose.Types.ObjectId.isValid(createdBy)) {
		query.createdBy = new mongoose.Types.ObjectId(createdBy);
	}

	if (startDate || endDate) {
		query.createdAt = {};
		if (startDate) query.createdAt.$gte = new Date(startDate);
		if (endDate) {
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			query.createdAt.$lte = end;
		}
	}

	if (month && year) {
		const numericMonth = Number(month);
		const numericYear = Number(year);
		if (
			isNaN(numericMonth) ||
			numericMonth < 1 ||
			numericMonth > 12 ||
			isNaN(numericYear) ||
			numericYear < 1000 ||
			numericYear > 9999
		) {
			return null;
		}
		query.createdAt = {
			$gte: new Date(numericYear, numericMonth - 1, 1),
			$lt: new Date(numericYear, numericMonth, 1),
		};
	}

	return query;
};

export const getLeadActivity = async (req, res) => {
	try {
		const {
			page = 1,
			limit = 20,
			month,
			year,
			leadId,
			action,
			createdBy,
			startDate,
			endDate,
		} = req.query;

		const query = buildBaseQuery({
			leadId,
			action,
			createdBy,
			startDate,
			endDate,
			month,
			year,
		});

		if (query === null) {
			return res
				.status(400)
				.json({ message: "Invalid filter parameters" });
		}

		if (!action) {
			query.$or = [
				{ action: { $ne: leadActivityActions.LEAD_UPLOADED } },
				{
					action: leadActivityActions.LEAD_UPLOADED,
					$or: [
						{ "metadata.totalCreated": { $gt: 0 } },
						{ "metadata.totalFailed": { $gt: 0 } },
					],
				},
			];
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(100, Math.max(1, Number(limit) || 20));

		const [logs, total] = await Promise.all([
			LeadActivity.find(query)
				.populate("createdBy", "firstName lastName email role")
				.sort({ createdAt: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit)
				.select("action summary createdBy createdAt leadId metadata"),
			LeadActivity.countDocuments(query),
		]);

		const data = logs.map(log => {
			const raw = log.toObject();
			return {
				...raw,
				metadata: stripMetadataForList(raw.action, raw.metadata),
				actionText:
					leadActivityActionsNumToStr[log.action] ?? "Unknown",
			};
		});

		return res.status(200).json({
			success: true,
			data,
			pagination: {
				total,
				page: numericPage,
				limit: numericLimit,
				pages: Math.ceil(total / numericLimit),
			},
		});
	} catch (err) {
		console.error("getLeadActivity error:", err);
		return res
			.status(500)
			.json({ message: "Failed to fetch lead activity" });
	}
};

export const getLeadActivityDetail = async (req, res) => {
	try {
		const { logId } = req.params;
		const { leadId } = req.query;

		if (!mongoose.Types.ObjectId.isValid(logId)) {
			return res.status(400).json({ message: "Invalid log id" });
		}

		const query = { _id: logId };

		if (leadId !== undefined) {
			if (!mongoose.Types.ObjectId.isValid(leadId)) {
				return res.status(400).json({ message: "Invalid lead id" });
			}
			const leadObjId = new mongoose.Types.ObjectId(leadId);
			query.$or = [
				{ leadId: leadObjId },
				{ "metadata.leadIds": leadObjId },
				{ action: leadActivityActions.LEAD_UPLOADED },
			];
		}

		const log = await LeadActivity.findOne(query)
			.populate("createdBy", "firstName lastName email role")
			.lean();

		if (!log) {
			return res.status(404).json({ message: "Lead activity not found" });
		}

		const enrichFn = ENRICHMENT_MAP[log.action];
		const enrichedMeta = enrichFn
			? await enrichFn(log.metadata ?? {}, log)
			: (log.metadata ?? {});

		return res.status(200).json({
			success: true,
			data: {
				...log,
				metadata: enrichedMeta,
				actionText:
					leadActivityActionsNumToStr[log.action] ?? "Unknown",
			},
		});
	} catch (err) {
		console.error("getLeadActivityDetail error:", err);
		return res
			.status(500)
			.json({ message: "Failed to fetch lead activity detail" });
	}
};

export const getLeadActivityLeads = async (req, res) => {
	try {
		const { logId } = req.params;
		const { page = 1, limit = 10, type = "saved" } = req.query;

		if (!mongoose.Types.ObjectId.isValid(logId)) {
			return res.status(400).json({ message: "Invalid log id" });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(50, Math.max(1, Number(limit) || 10));

		const log = await LeadActivity.findById(logId)
			.select("leadId action metadata")
			.lean();

		if (!log) {
			return res.status(404).json({ message: "Lead activity not found" });
		}

		if (log.action === leadActivityActions.LEAD_UPLOADED) {
			const uploadSessionId = log.metadata?.uploadSessionId;
			if (!uploadSessionId) {
				return res.status(200).json({
					success: true,
					data: [],
					pagination: {
						total: 0,
						page: 1,
						limit: numericLimit,
						pages: 0,
					},
				});
			}

			if (type === "failed") {
				const failedQuery = {
					uploadSessionId: new mongoose.Types.ObjectId(
						uploadSessionId
					),
				};
				const [total, failedLeads] = await Promise.all([
					FailedLead.countDocuments(failedQuery),
					FailedLead.find(failedQuery)
						.sort({ createdAt: -1 })
						.skip((numericPage - 1) * numericLimit)
						.limit(numericLimit)
						.select("data failedReason")
						.lean(),
				]);
				return res.status(200).json({
					success: true,
					data: failedLeads.map(f => ({
						name: `${f.data?.firstName ?? ""} ${f.data?.lastName ?? ""}`.trim(),
						studentMobile: f.data?.studentMobile ?? null,
						parentMobile: f.data?.parentMobile ?? null,
						whatsappNumber: f.data?.whatsappNumber ?? null,
						failedReason: f.failedReason,
						isFailed: true,
					})),
					pagination: {
						total,
						page: numericPage,
						limit: numericLimit,
						pages: Math.ceil(total / numericLimit),
					},
				});
			}

			const ops = await Operation.find({
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				status: "completed",
			})
				.select("leadIds")
				.lean();

			const allLeadIds = ops.flatMap(op => op.leadIds ?? []);
			const total = allLeadIds.length;
			if (total === 0) {
				return res.status(200).json({
					success: true,
					data: [],
					pagination: {
						total: 0,
						page: 1,
						limit: numericLimit,
						pages: 0,
					},
				});
			}

			const pageIds = allLeadIds.slice(
				(numericPage - 1) * numericLimit,
				numericPage * numericLimit
			);
			const leads = await Lead.find({ _id: { $in: pageIds } })
				.select(
					"firstName lastName studentMobile parentMobile whatsappNumber"
				)
				.lean();

			return res.status(200).json({
				success: true,
				data: leads.map(mapLead),
				pagination: {
					total,
					page: numericPage,
					limit: numericLimit,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		if (log.action === leadActivityActions.LEAD_MOVED) {
			const leadIds =
				type === "skipped"
					? (log.metadata?.skippedLeadIds ?? [])
					: (log.metadata?.leadIds ?? []);
			const total = leadIds.length;
			if (total === 0) {
				return res.status(200).json({
					success: true,
					data: [],
					pagination: {
						total: 0,
						page: 1,
						limit: numericLimit,
						pages: 0,
					},
				});
			}
			const pageIds = leadIds.slice(
				(numericPage - 1) * numericLimit,
				numericPage * numericLimit
			);
			const leads = await Lead.find({ _id: { $in: pageIds } })
				.select(
					"firstName lastName studentMobile parentMobile whatsappNumber"
				)
				.lean();
			return res.status(200).json({
				success: true,
				data: leads.map(mapLead),
				pagination: {
					total,
					page: numericPage,
					limit: numericLimit,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		if (
			log.action === leadActivityActions.LEAD_UPDATED ||
			log.action === leadActivityActions.LEAD_GLOBALLY_DELETED
		) {
			if (!log.leadId) {
				return res.status(200).json({
					success: true,
					data: [],
					pagination: {
						total: 0,
						page: 1,
						limit: numericLimit,
						pages: 0,
					},
				});
			}
			const lead = await Lead.findById(log.leadId)
				.select(
					"firstName lastName studentMobile parentMobile whatsappNumber"
				)
				.lean();
			return res.status(200).json({
				success: true,
				data: lead ? [mapLead(lead)] : [],
				pagination: {
					total: lead ? 1 : 0,
					page: 1,
					limit: numericLimit,
					pages: lead ? 1 : 0,
				},
			});
		}

		return res
			.status(400)
			.json({ message: "This action does not support lead listing" });
	} catch (err) {
		console.error("getLeadActivityLeads error:", err);
		return res
			.status(500)
			.json({ message: "Failed to fetch lead activity leads" });
	}
};

export const getLeadActivityMonths = async (req, res) => {
	try {
		const { leadId, action, createdBy, startDate, endDate } = req.query;

		const match = buildBaseQuery({
			leadId,
			action,
			createdBy,
			startDate,
			endDate,
		});
		if (match === null) {
			return res
				.status(400)
				.json({ message: "Invalid filter parameters" });
		}

		if (!action) {
			match.$or = [
				{ action: { $ne: leadActivityActions.LEAD_UPLOADED } },
				{
					action: leadActivityActions.LEAD_UPLOADED,
					$or: [
						{ "metadata.totalCreated": { $gt: 0 } },
						{ "metadata.totalFailed": { $gt: 0 } },
					],
				},
			];
		}

		const months = await LeadActivity.aggregate([
			{ $match: match },
			{
				$group: {
					_id: {
						year: { $year: "$createdAt" },
						month: { $month: "$createdAt" },
					},
					count: { $sum: 1 },
					latest: { $max: "$createdAt" },
				},
			},
			{ $sort: { latest: -1 } },
			{
				$project: {
					_id: 0,
					year: "$_id.year",
					month: "$_id.month",
					count: 1,
				},
			},
		]);

		return res.status(200).json({ success: true, data: months });
	} catch (err) {
		console.error("getLeadActivityMonths error:", err);
		return res
			.status(500)
			.json({ message: "Failed to fetch lead activity months" });
	}
};

export const getLeadTimeline = async (req, res) => {
	try {
		const { leadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead id" });
		}

		const leadObjectId = new mongoose.Types.ObjectId(leadId);
		const [lead, operation, campaignLogs, leadUpdateLogs] =
			await Promise.all([
				Lead.findById(leadObjectId)
					.select(
						"firstName lastName studentMobile parentMobile whatsappNumber sourceOfLead createdAt"
					)
					.lean(),
				Operation.findOne({ leadIds: leadObjectId })
					.sort({ createdAt: 1 })
					.populate("uploadedBy", "firstName lastName email role")
					.lean(),

				CampaignActivity.find({
					leadIds: leadObjectId,
					action: {
						$in: [
							activityLogActions.LEAD_MOVED,
							activityLogActions.LEAD_CALLER_ASSIGNED,
							activityLogActions.LEAD_STAGE_CHANGED,
							activityLogActions.LEAD_UPDATED,
							activityLogActions.CALL_LOG_ADDED,
							activityLogActions.LEAD_DELETED,
							activityLogActions.LEAD_BULK_DELETED,
							activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN,
						],
					},
				})
					.populate("createdBy", "firstName lastName email role")
					.populate(
						"campaignId",
						"campaignName campaignStatus campaignType"
					)
					.lean(),
				LeadActivity.find({
					leadId: leadObjectId,
					action: {
						$in: [
							leadActivityActions.LEAD_GLOBALLY_DELETED,
							leadActivityActions.LEAD_MOVED,
						],
					},
				})
					.populate("createdBy", "firstName lastName email role")
					.lean(),
			]);

		if (!lead) {
			return res.status(404).json({ message: "Lead not found" });
		}
		let uploadCampaign = null;
		if (operation?.campaignId) {
			const alreadyPopulated =
				operation.campaignId.campaignName !== undefined;

			if (alreadyPopulated) {
				uploadCampaign = operation.campaignId;
			} else {
				const rawId = operation.campaignId._id ?? operation.campaignId;
				if (rawId && mongoose.Types.ObjectId.isValid(String(rawId))) {
					uploadCampaign = await Campaign.findById(rawId)
						.select("campaignName campaignStatus campaignType")
						.lean();
				}
			}
		}

		const isGlobal = !uploadCampaign;

		const timeline = [];
		timeline.push({
			_id: `create-${leadObjectId}`,
			source: isGlobal ? "lead" : "campaign",
			action: isGlobal
				? leadActivityActions.LEAD_UPLOADED
				: activityLogActions.LEAD_BATCH_UPLOADED,
			actionText: "Lead Created",
			summary: isGlobal
				? "Lead created and added to global pool"
				: `Lead created and added to "${uploadCampaign.campaignName}"`,

			createdAt: lead.createdAt,
			createdBy: operation?.uploadedBy ?? null,
			campaign: uploadCampaign
				? {
						_id: uploadCampaign._id,
						campaignName: uploadCampaign.campaignName,
						campaignStatus: uploadCampaign.campaignStatus,
						campaignType: uploadCampaign.campaignType,
					}
				: null,
			metadata: {
				isSynthetic: true,
				isGlobal,
				lead: {
					name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
					studentMobile: lead.studentMobile ?? null,
					parentMobile: lead.parentMobile ?? null,
					whatsappNumber: lead.whatsappNumber ?? null,
					sourceOfLead: lead.sourceOfLead ?? null,
				},
			},
		});

		for (const log of campaignLogs) {
			const campaign = log.campaignId
				? {
						_id: log.campaignId._id ?? log.campaignId,
						campaignName: log.campaignId.campaignName ?? null,
						campaignStatus: log.campaignId.campaignStatus ?? null,
						campaignType: log.campaignId.campaignType ?? null,
					}
				: null;

			timeline.push({
				_id: log._id,
				source: "campaign",
				action: log.action,
				actionText: activityLogActionsNumToStr[log.action] ?? "Unknown",
				summary:
					log.action === activityLogActions.LEAD_BATCH_UPLOADED
						? `Added to "${campaign?.campaignName ?? "campaign"}" via upload`
						: log.action === activityLogActions.LEAD_MOVED
							? `Added to "${campaign?.campaignName ?? "campaign"}"`
							: log.action ===
								  activityLogActions.LEAD_CALLER_ASSIGNED
								? `Caller assigned in "${campaign?.campaignName ?? "campaign"}"`
								: log.action ===
									  activityLogActions.LEAD_STAGE_CHANGED
									? `Stage changed in "${campaign?.campaignName ?? "campaign"}"`
									: log.action ===
										  activityLogActions.CALL_LOG_ADDED
										? `Call logged in "${campaign?.campaignName ?? "campaign"}"`
										: log.action ===
													activityLogActions.LEAD_DELETED ||
											  log.action ===
													activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN
											? `Removed from "${campaign?.campaignName ?? "campaign"}"`
											: log.action ===
												  activityLogActions.LEAD_UPDATED
												? `Campaign fields updated in "${campaign?.campaignName ?? "campaign"}"`
												: log.summary,
				createdAt: log.createdAt,
				createdBy: log.createdBy ?? null,
				campaign,
				metadata: stripCampaignMetadataForTimeline(
					log.action,
					log.metadata ?? {}
				),
			});
		}

		for (const log of leadUpdateLogs) {
			timeline.push({
				_id: log._id,
				source: "lead",
				action: log.action,
				actionText:
					leadActivityActionsNumToStr[log.action] ?? "Unknown",
				summary: log.summary,
				createdAt: log.createdAt,
				createdBy: log.createdBy ?? null,
				campaign: null,
				metadata: {
					changedCount: log.metadata?.changedFields
						? Object.keys(log.metadata.changedFields).length
						: 0,
				},
			});
		}

		timeline.sort(
			(a, b) =>
				new Date(b.createdAt).getTime() -
				new Date(a.createdAt).getTime()
		);

		const capped = timeline.slice(0, 500);

		return res.status(200).json({
			success: true,
			total: timeline.length,
			data: capped,
		});
	} catch (err) {
		console.error("getLeadTimeline error:", err);
		return res
			.status(500)
			.json({ message: "Failed to fetch lead timeline" });
	}
};
