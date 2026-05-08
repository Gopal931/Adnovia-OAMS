import mongoose from "mongoose";
import { CampaignActivity } from "../models/CampaignActivity.js";
import {
	activityLogActionsNumToStr,
	activityLogActions,
} from "../constants/index.js";
import User from "../models/User.js";
import { Lead } from "../models/Lead.js";
import { FailedLead } from "../models/FailedLead.js";
import { Operation } from "../models/Operation.js";
import { CallLogs } from "../models/CallLogs.js";
import { CampaignLead } from "../models/CampaignLead.js";
import { getSignedRecordingUrl } from "../utils/getSignedRecordingUrl.js";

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

const getUsersByIds = async ids => {
	if (!Array.isArray(ids) || ids.length === 0) return [];
	const validIds = ids.filter(id => mongoose.Types.ObjectId.isValid(id));
	if (validIds.length === 0) return [];
	const users = await User.find({ _id: { $in: validIds } })
		.select("firstName lastName email mobile countryCode")
		.lean();
	return users.map(u => {
		const mobile = u.mobile
			? `+${(u.countryCode ?? "91").replace(/^\+/, "")} ${u.mobile}`
			: null;
		return {
			_id: u._id,
			name: `${u.firstName} ${u.lastName ?? ""}`.trim(),
			email: u.email ?? null,
			mobile,
		};
	});
};

const attachStages = async (leads, campaignId) => {
	if (!leads.length || !campaignId) return leads;
	const leadIds = leads.map(l => l._id);
	const campaignLeads = await CampaignLead.find(
		{ leadId: { $in: leadIds }, campaignId },
		{ leadId: 1, stage: 1 }
	).lean();
	const stageMap = new Map(
		campaignLeads.map(cl => [cl.leadId.toString(), cl.stage ?? null])
	);
	return leads.map(l => ({
		...l,
		stage: stageMap.get(l._id.toString()) ?? null,
	}));
};

const enrichCampaignCreated = async meta => {
	const callerIds = meta.assignedCallers ?? [];
	const callers = await getUsersByIds(callerIds);
	return { ...meta, callers };
};

const enrichCampaignUpdated = async meta => {
	const enriched = { ...meta };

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

	if (
		Array.isArray(enriched.addedCallers) &&
		enriched.addedCallers.length > 0
	) {
		enriched.addedCallers = await getUsersByIds(enriched.addedCallers);
	}

	if (
		Array.isArray(enriched.removedCallers) &&
		enriched.removedCallers.length > 0
	) {
		enriched.removedCallers = await getUsersByIds(enriched.removedCallers);
	}

	return enriched;
};

const enrichCampaignStatusChanged = async meta => {
	return meta;
};

const enrichCampaignCallersUpdated = async meta => {
	const enriched = { ...meta };

	if (
		Array.isArray(enriched.addedCallers) &&
		enriched.addedCallers.length > 0
	) {
		enriched.addedCallers = await getUsersByIds(enriched.addedCallers);
	}

	if (
		Array.isArray(enriched.removedCallers) &&
		enriched.removedCallers.length > 0
	) {
		enriched.removedCallers = await getUsersByIds(enriched.removedCallers);
	}

	return enriched;
};

const enrichLeadBatchUploaded = async meta => {
	return {
		totalSaved: meta.totalSaved ?? 0,
		totalFailed: meta.totalFailed ?? 0,
	};
};

const enrichLeadUpdated = async meta => {
	const enriched = { ...meta };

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

const enrichCallLogAdded = async meta => {
	const enriched = { ...meta };

	if (enriched.callLogId) {
		const callLog = await CallLogs.findById(enriched.callLogId)
			.populate("callerId", "firstName lastName email")
			.lean();

		if (callLog) {
			const signedRecordingUrl = callLog.callRecordingUrl
				? await getSignedRecordingUrl(callLog.callRecordingUrl)
				: null;
			enriched.callLog = {
				remarks: callLog.remarks,
				leadStatusAfterCall: callLog.leadStatusAfterCall,
				callPickedBy: callLog.callPickedBy ?? null,
				feeDiscussion: callLog.feeDiscussion ?? null,
				scopeOfDegree: callLog.scopeOfDegree ?? null,
				programDetails: callLog.programDetails ?? null,
				campusLocation: callLog.campusLocation ?? null,
				uspsExplained: callLog.uspsExplained ?? null,
				nextAction: callLog.nextAction ?? null,
				hasRecording: !!callLog.callRecordingUrl,
				callRecordingUrl: signedRecordingUrl ?? null,
				callDate: callLog.callDate,
				caller: callLog.callerId
					? {
							_id: callLog.callerId._id,
							name: `${callLog.callerId.firstName} ${callLog.callerId.lastName ?? ""}`.trim(),
							email: callLog.callerId.email ?? null,
						}
					: null,
			};
			delete enriched.callLogId;
		}
	}

	return enriched;
};

const enrichLeadDeleted = async (meta, leadIds) => {
	const leadId = leadIds?.[0];
	if (!leadId || !mongoose.Types.ObjectId.isValid(String(leadId)))
		return meta ?? {};
	const lead = await Lead.findById(leadId)
		.select("firstName lastName studentMobile parentMobile whatsappNumber")
		.lean();
	const campaignLead = lead
		? await CampaignLead.findOne({ leadId: lead._id }, { stage: 1 }).lean()
		: null;
	return {
		...meta,
		lead: lead
			? {
					name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
					studentMobile: lead.studentMobile ?? null,
					parentMobile: lead.parentMobile ?? null,
					whatsappNumber: lead.whatsappNumber ?? null,
					stage: campaignLead?.stage ?? null,
				}
			: null,
	};
};

const enrichLeadBulkDeleted = async (meta, leadIds) => {
	const leadId = leadIds?.[0];
	if (!leadId || !mongoose.Types.ObjectId.isValid(String(leadId)))
		return meta ?? {};
	const campaignLead = await CampaignLead.findOne(
		{ leadId },
		{ stage: 1 }
	).lean();
	return {
		...meta,
		count: leadIds.length,
		stage: campaignLead?.stage ?? null,
	};
};

const enrichLeadCallerAssigned = async (meta, leadIds) => {
	const enriched = { ...meta };

	if (enriched.callerId) {
		const caller = await getUserName(enriched.callerId);
		enriched.caller = caller;
		delete enriched.callerId;
	}

	enriched.count = Array.isArray(leadIds) ? leadIds.length : 0;

	return enriched;
};

const enrichLeadStageChanged = async (meta, leadIds) => {
	return {
		...(meta ?? {}),
		count: meta?.count ?? (Array.isArray(leadIds) ? leadIds.length : 0),
	};
};

const enrichLeadMoved = async (meta, leadIds) => {
	return {
		...(meta ?? {}),
		count: Number(
			meta?.totalMoved ??
				meta?.count ??
				(Array.isArray(leadIds) ? leadIds.length : 0)
		),
	};
};

const enrichLeadRemovedFromCampaign = async (meta, leadIds) => {
	const leadId = leadIds?.[0];
	let lead = null;

	if (leadId && mongoose.Types.ObjectId.isValid(String(leadId))) {
		lead = await Lead.findById(leadId)
			.select(
				"firstName lastName studentMobile parentMobile whatsappNumber"
			)
			.lean();
	}

	const campaignLead = lead
		? await CampaignLead.findOne({ leadId: lead._id }, { stage: 1 }).lean()
		: null;

	return {
		...(meta ?? {}),
		count: Array.isArray(leadIds) ? leadIds.length : 0,
		lead: lead
			? {
					name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
					studentMobile: lead.studentMobile ?? null,
					parentMobile: lead.parentMobile ?? null,
					whatsappNumber: lead.whatsappNumber ?? null,
					stage: campaignLead?.stage ?? null,
				}
			: null,
	};
};

const ENRICHMENT_MAP = {
	[activityLogActions.CAMPAIGN_CREATED]: enrichCampaignCreated,
	[activityLogActions.CAMPAIGN_UPDATED]: enrichCampaignUpdated,
	[activityLogActions.CAMPAIGN_STATUS_CHANGED]: enrichCampaignStatusChanged,
	[activityLogActions.CAMPAIGN_CALLERS_UPDATED]: enrichCampaignCallersUpdated,
	[activityLogActions.LEAD_BATCH_UPLOADED]: enrichLeadBatchUploaded,
	[activityLogActions.LEAD_UPDATED]: enrichLeadUpdated,
	[activityLogActions.LEAD_DELETED]: enrichLeadDeleted,
	[activityLogActions.LEAD_BULK_DELETED]: enrichLeadBulkDeleted,
	[activityLogActions.LEAD_CALLER_ASSIGNED]: enrichLeadCallerAssigned,
	[activityLogActions.LEAD_STAGE_CHANGED]: enrichLeadStageChanged,
	[activityLogActions.CALL_LOG_ADDED]: enrichCallLogAdded,
	[activityLogActions.LEAD_MOVED]: enrichLeadMoved,
	[activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN]:
		enrichLeadRemovedFromCampaign,
};

const stripMetadataForList = (action, metadata = {}) => {
	metadata = metadata ?? {};
	switch (action) {
		case activityLogActions.CAMPAIGN_UPDATED:
			return {
				changedCount: metadata.changedFields
					? Object.keys(metadata.changedFields).length
					: 0,
				addedCount: Number(metadata.addedCount ?? 0),
				removedCount: Number(metadata.removedCount ?? 0),
			};

		case activityLogActions.CAMPAIGN_CALLERS_UPDATED:
			return {
				addedCount: Number(metadata.addedCount ?? 0),
				removedCount: Number(metadata.removedCount ?? 0),
			};

		case activityLogActions.CAMPAIGN_CREATED:
			return {
				campaignType: metadata.campaignType,
				campaignStatus: metadata.campaignStatus,
				totalCallers:
					metadata.totalCallers ??
					(Array.isArray(metadata.assignedCallers)
						? metadata.assignedCallers.length
						: 0),
			};

		case activityLogActions.CAMPAIGN_STATUS_CHANGED:
			return { from: metadata.from, to: metadata.to };

		case activityLogActions.LEAD_BATCH_UPLOADED:
			return {
				totalSaved: Number(metadata.totalSaved ?? 0),
				totalFailed: Number(metadata.totalFailed ?? 0),
			};

		case activityLogActions.LEAD_CALLER_ASSIGNED:
		case activityLogActions.LEAD_STAGE_CHANGED:
		case activityLogActions.LEAD_MOVED:
		case activityLogActions.LEAD_BULK_DELETED:
			return { count: Number(metadata.count ?? 0) };

		default:
			return metadata;
	}
};

export const getCampaignActivity = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const {
			page = 1,
			limit = 20,
			month,
			year,
			action,
			createdBy,
			startDate,
			endDate,
		} = req.query;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(100, Math.max(1, Number(limit) || 20));

		const query = { campaignId: new mongoose.Types.ObjectId(campaignId) };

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
				return res
					.status(400)
					.json({ message: "Invalid month or year provided" });
			}

			const start = new Date(numericYear, numericMonth - 1, 1);
			const end = new Date(numericYear, numericMonth, 1);
			query.createdAt = { $gte: start, $lt: end };
		}

		const [logs, total] = await Promise.all([
			CampaignActivity.find(query)
				.populate("createdBy", "firstName lastName email role")
				.sort({ createdAt: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit)
				.select(
					"action summary createdBy createdAt metadata campaignId"
				),
			CampaignActivity.countDocuments(query),
		]);

		const data = logs.map(log => {
			const raw = log.toObject();
			return {
				...raw,
				metadata: stripMetadataForList(raw.action, raw.metadata),
				actionText: activityLogActionsNumToStr[log.action] ?? "Unknown",
			};
		});

		res.status(200).json({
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
		console.error("getCampaignActivity error:", err);
		res.status(500).json({ message: "Failed to fetch activity logs" });
	}
};

export const getActivityDetail = async (req, res) => {
	try {
		const { id: campaignId, logId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		if (!mongoose.Types.ObjectId.isValid(logId)) {
			return res.status(400).json({ message: "Invalid log id" });
		}

		const log = await CampaignActivity.findOne({ _id: logId, campaignId })
			.populate("createdBy", "firstName lastName email role")
			.lean();

		if (!log) {
			return res.status(404).json({ message: "Activity log not found" });
		}

		const enrichFn = ENRICHMENT_MAP[log.action];
		const enrichedMeta = enrichFn
			? await enrichFn(log.metadata ?? {}, log.leadIds ?? [])
			: (log.metadata ?? {});

		res.status(200).json({
			success: true,
			data: {
				...Object.fromEntries(
					Object.entries(log).filter(([key]) => key !== "leadIds")
				),
				metadata: enrichedMeta,
				actionText: activityLogActionsNumToStr[log.action] ?? "Unknown",
			},
		});
	} catch (err) {
		console.error("getActivityDetail error:", err);
		res.status(500).json({ message: "Failed to fetch activity detail" });
	}
};

export const getActivityLeads = async (req, res) => {
	try {
		const { id: campaignId, logId } = req.params;
		const { page = 1, limit = 10, type = "saved" } = req.query;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}
		if (!mongoose.Types.ObjectId.isValid(logId)) {
			return res.status(400).json({ message: "Invalid log id" });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(50, Math.max(1, Number(limit) || 10));

		const log = await CampaignActivity.findOne({ _id: logId, campaignId })
			.select("leadIds action metadata")
			.lean();

		if (!log) {
			return res.status(404).json({ message: "Activity log not found" });
		}

		const mapLead = l => ({
			_id: l._id,
			name: `${l.firstName} ${l.lastName ?? ""}`.trim(),
			studentMobile: l.studentMobile ?? null,
			parentMobile: l.parentMobile ?? null,
			whatsappNumber: l.whatsappNumber ?? null,
			stage: l.stage ?? null,
		});

		if (log.action === activityLogActions.LEAD_BATCH_UPLOADED) {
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
				const query = { campaignId, uploadSessionId };
				const total = await FailedLead.countDocuments(query);
				const failedLeads = await FailedLead.find(query)
					.sort({ createdAt: -1 })
					.skip((numericPage - 1) * numericLimit)
					.limit(numericLimit)
					.select("data failedReason")
					.lean();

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
				campaignId,
				uploadSessionId,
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

			const leads = await Lead.find({ _id: { $in: allLeadIds } })
				.select(
					"firstName lastName studentMobile parentMobile whatsappNumber"
				)
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit)
				.lean();
			const leadsWithStage = await attachStages(leads, campaignId);
			return res.status(200).json({
				success: true,
				data: leadsWithStage.map(mapLead),
				pagination: {
					total,
					page: numericPage,
					limit: numericLimit,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		if (
			log.action === activityLogActions.LEAD_DELETED ||
			log.action === activityLogActions.LEAD_BULK_DELETED ||
			log.action === activityLogActions.LEAD_MOVED ||
			log.action === activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN ||
			log.action === activityLogActions.LEAD_UPDATED ||
			log.action === activityLogActions.CALL_LOG_ADDED
		) {
			const leadIds = log.leadIds ?? [];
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
			const leadsWithStage = await attachStages(leads, campaignId);

			return res.status(200).json({
				success: true,
				data: leadsWithStage.map(mapLead),
				pagination: {
					total,
					page: numericPage,
					limit: numericLimit,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		if (
			log.action === activityLogActions.LEAD_STAGE_CHANGED ||
			log.action === activityLogActions.LEAD_CALLER_ASSIGNED
		) {
			const leadIds = log.leadIds ?? [];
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

			let leads = await Lead.find({
				_id: { $in: pageIds },
				isDeleted: { $ne: true },
			})
				.select(
					"firstName lastName studentMobile parentMobile whatsappNumber"
				)
				.lean();

			// Older caller-assigned and stage-changed logs stored CampaignLead ids instead of Lead ids.
			if (
				(log.action === activityLogActions.LEAD_CALLER_ASSIGNED ||
					log.action === activityLogActions.LEAD_STAGE_CHANGED) &&
				leads.length === 0 &&
				pageIds.length > 0
			) {
				const campaignLeadRows = await CampaignLead.find(
					{ _id: { $in: pageIds } },
					{ leadId: 1 }
				).lean();

				const actualLeadIds = campaignLeadRows.map(row => row.leadId);

				leads = await Lead.find({
					_id: { $in: actualLeadIds },
					isDeleted: { $ne: true },
				})
					.select(
						"firstName lastName studentMobile parentMobile whatsappNumber"
					)
					.lean();
			}

			const leadsWithStage = await attachStages(leads, campaignId);
			return res.status(200).json({
				success: true,
				data: leadsWithStage.map(mapLead),
				pagination: {
					total,
					page: numericPage,
					limit: numericLimit,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		return res
			.status(400)
			.json({ message: "This action does not support lead listing" });
	} catch (err) {
		console.error("getActivityLeads error:", err);
		res.status(500).json({ message: "Failed to fetch leads" });
	}
};

export const getActivityMonths = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { action, createdBy, startDate, endDate } = req.query;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const matchStage = {
			campaignId: new mongoose.Types.ObjectId(campaignId),
		};

		if (action && !isNaN(Number(action))) {
			matchStage.action = Number(action);
		}

		if (createdBy && mongoose.Types.ObjectId.isValid(createdBy)) {
			matchStage.createdBy = new mongoose.Types.ObjectId(createdBy);
		}

		if (startDate || endDate) {
			matchStage.createdAt = {};
			if (startDate) matchStage.createdAt.$gte = new Date(startDate);
			if (endDate) {
				const end = new Date(endDate);
				end.setHours(23, 59, 59, 999);
				matchStage.createdAt.$lte = end;
			}
		}

		const months = await CampaignActivity.aggregate([
			{ $match: matchStage },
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

		res.status(200).json({ success: true, data: months });
	} catch (err) {
		console.error("getActivityMonths error:", err);
		res.status(500).json({ message: "Failed to fetch activity months" });
	}
};
