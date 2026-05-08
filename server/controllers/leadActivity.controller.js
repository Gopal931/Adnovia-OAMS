import mongoose from "mongoose";
import {
	leadActivityActions,
	leadActivityActionsNumToStr,
} from "../constants/index.js";
import { LeadActivity } from "../models/LeadActivity.js";
import { Lead } from "../models/Lead.js";
import User from "../models/User.js";
import { Campaign } from "../models/Campaign.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";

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

	return enriched;
};

const ENRICHMENT_MAP = {
	[leadActivityActions.LEAD_UPLOADED]: enrichLeadUploaded,
	[leadActivityActions.LEAD_UPDATED]: enrichLeadUpdated,
	[leadActivityActions.LEAD_MOVED]: enrichLeadMoved,
	[leadActivityActions.LEAD_GLOBALLY_DELETED]: enrichLeadGloballyDeleted,
};

const buildQuery = leadId => {
	const query = {};

	if (leadId !== undefined) {
		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return null;
		}

		query.leadId = new mongoose.Types.ObjectId(leadId);
	}

	return query;
};

const mapLead = lead => ({
	_id: lead._id,
	name: `${lead.firstName} ${lead.lastName ?? ""}`.trim(),
	studentMobile: lead.studentMobile ?? null,
	parentMobile: lead.parentMobile ?? null,
	whatsappNumber: lead.whatsappNumber ?? null,
});

export const getLeadActivity = async (req, res) => {
	try {
		const { page = 1, limit = 20, month, year, leadId } = req.query;

		const query = buildQuery(leadId);
		if (query === null) {
			return res.status(400).json({ message: "Invalid lead id" });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.min(100, Math.max(1, Number(limit) || 20));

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
			LeadActivity.find(query)
				.populate("createdBy", "firstName lastName email role")
				.sort({ createdAt: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit)
				.select("action summary createdBy createdAt leadId metadata"),
			LeadActivity.countDocuments(query),
		]);

		const data = logs.map(log => ({
			...log.toObject(),
			actionText: leadActivityActionsNumToStr[log.action] ?? "Unknown",
		}));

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

			query.leadId = new mongoose.Types.ObjectId(leadId);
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
				const failedQuery = { uploadSessionId };
				const total = await FailedLead.countDocuments(failedQuery);
				const failedLeads = await FailedLead.find(failedQuery)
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
			const leadIds = log.metadata?.leadIds ?? [];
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
		const { leadId } = req.query;

		const match = {};
		if (leadId !== undefined) {
			if (!mongoose.Types.ObjectId.isValid(leadId)) {
				return res.status(400).json({ message: "Invalid lead id" });
			}

			match.leadId = new mongoose.Types.ObjectId(leadId);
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
