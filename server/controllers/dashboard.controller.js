import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";
import { CallLogs } from "../models/CallLogs.js";
import {
	CONNECTED_CALL_STATUSES as CONNECTED_STATUSES,
	NOT_CONNECTED_CALL_STATUSES as NOT_CONNECTED_STATUSES,
	FOLLOW_UP_CALL_STATUSES as FOLLOW_UP_STATUSES,
	CHART_HOUR_LABELS as HOUR_LABELS,
	CHART_DAY_LABELS as DAY_LABELS,
	WARM_LEAD_STATUSES,
	HOT_LEAD_STATUSES,
	COLD_LEAD_STATUSES,
} from "../constants/index.js";
import User from "../models/User.js";
import { CampaignLead } from "../models/CampaignLead.js";

const getGroupingMode = (from, to) => {
	const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
	if (diffDays <= 1) return "hour";
	if (diffDays <= 31) return "day";
	return "week";
};

const buildLabel = (id, grouping, rangeStart) => {
	if (grouping === "hour") return HOUR_LABELS[id] ?? `${id}:00`;
	if (grouping === "day") return DAY_LABELS[id] ?? `Day ${id}`;
	const weekNum =
		id - Math.floor(rangeStart.getTime() / (1000 * 60 * 60 * 24 * 7)) + 1;
	return `Week ${weekNum > 0 ? weekNum : 1}`;
};

const getLeadsMap = async leadIds => {
	const leads = await Lead.find(
		{ _id: { $in: leadIds } },
		{ firstName: 1, middleName: 1, lastName: 1 }
	).lean();
	return Object.fromEntries(leads.map(l => [l._id.toString(), l]));
};

const getCampaignsMap = async campaignIds => {
	const campaigns = await Campaign.find(
		{ _id: { $in: campaignIds } },
		{ campaignName: 1 }
	).lean();
	return Object.fromEntries(campaigns.map(c => [c._id.toString(), c]));
};

const formatCallTime = date =>
	new Date(date).toLocaleTimeString("en-IN", {
		hour: "numeric",
		minute: "2-digit",
		hour12: true,
		timeZone: "Asia/Kolkata",
	});

const getCallerAssignedCampaigns = callerId =>
	Campaign.countDocuments({
		assignedToCaller: { $in: [callerId] },
		campaignStatus: "Active",
	});

const getCallerTotalLeads = async callerId => {
	const result = await CampaignLead.aggregate([
		{
			$match: {
				assignedCaller: callerId,
				isRemoved: { $ne: true },
			},
		},
		{
			$lookup: {
				from: "campaigns",
				localField: "campaignId",
				foreignField: "_id",
				as: "campaign",
			},
		},
		{
			$unwind: "$campaign",
		},
		{
			$match: {
				"campaign.campaignStatus": "Active",
			},
		},
		{
			$count: "total",
		},
	]);

	return result[0]?.total ?? 0;
};

const getCallerPendingFollowUps = async callerId => {
	const result = await CampaignLead.aggregate([
		{
			$match: {
				assignedCaller: callerId,
				isRemoved: { $ne: true },
				leadStatus: { $in: FOLLOW_UP_STATUSES },
			},
		},
		{
			$lookup: {
				from: "campaigns",
				localField: "campaignId",
				foreignField: "_id",
				as: "campaign",
			},
		},
		{
			$unwind: "$campaign",
		},
		{
			$match: {
				"campaign.campaignStatus": "Active",
			},
		},
		{
			$count: "total",
		},
	]);

	return result[0]?.total ?? 0;
};

const getCallerLeadsByStatus = callerId =>
	CampaignLead.aggregate([
		{
			$match: {
				assignedCaller: callerId,
				isRemoved: { $ne: true },
			},
		},
		{
			$lookup: {
				from: "campaigns",
				localField: "campaignId",
				foreignField: "_id",
				as: "campaign",
			},
		},
		{
			$unwind: "$campaign",
		},
		{
			$match: {
				"campaign.campaignStatus": "Active",
			},
		},
		{
			$group: {
				_id: "$leadStatus",
				count: { $sum: 1 },
			},
		},
		{
			$sort: { _id: 1 },
		},
	]);

const getCallerRecentLeads = async callerId => {
	const campaignLeads = await CampaignLead.find(
		{
			assignedCaller: callerId,
			isRemoved: { $ne: true },
			lastCallDate: { $ne: null },
		},
		{ leadId: 1, lastCallDate: 1, leadStatus: 1, campaignId: 1 }
	)
		.populate("leadId", "firstName middleName lastName")
		.populate("campaignId", "campaignName")
		.sort({ lastCallDate: -1 })
		.limit(5)
		.lean();

	return campaignLeads.map(cl => ({
		_id: cl.leadId?._id,
		firstName: cl.leadId?.firstName,
		middleName: cl.leadId?.middleName,
		lastName: cl.leadId?.lastName,
		leadStatus: cl.leadStatus,
		lastCallDate: cl.lastCallDate,
		campaignId: cl.campaignId,
	}));
};

const getCallerDateRange = mode => {
	const nowIST = new Date(
		new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
	);
	const end = new Date(nowIST);
	end.setHours(23, 59, 59, 999);
	const start = new Date(nowIST);
	if (mode === "week") {
		const day = nowIST.getDay(); // 0=Sun, 1=Mon...6=Sat
		const diffToMonday = day === 0 ? 6 : day - 1;
		start.setDate(nowIST.getDate() - diffToMonday);
	}
	start.setHours(0, 0, 0, 0);
	return { start, end };
};

export const getCallerDashboard = async (req, res) => {
	try {
		const callerId = new mongoose.Types.ObjectId(req.user._id);

		const [
			assignedCampaigns,
			totalLeads,
			pendingFollowUps,
			leadsByStatusRaw,
			recentLeads,
		] = await Promise.all([
			getCallerAssignedCampaigns(callerId),
			getCallerTotalLeads(callerId),
			getCallerPendingFollowUps(callerId),
			getCallerLeadsByStatus(callerId),
			getCallerRecentLeads(callerId),
		]);

		const leadsByStatus = Object.fromEntries(
			leadsByStatusRaw.map(item => [item._id, item.count])
		);

		return res.status(200).json({
			success: true,
			data: {
				assignedCampaigns,
				totalLeads,
				pendingFollowUps,
				leadsByStatus,
				recentLeads,
			},
		});
	} catch (err) {
		console.error("getCallerDashboard error:", err);
		res.status(500).json({ message: "Failed to fetch dashboard data." });
	}
};

export const getCallerCallsChart = async (req, res) => {
	try {
		const callerId = new mongoose.Types.ObjectId(req.user._id);
		const { mode = "today", from, to } = req.query;

		let start, end, grouping;

		if (mode === "today" || mode === "week") {
			const range = getCallerDateRange(mode);
			start = range.start;
			end = range.end;
			grouping = mode === "today" ? "hour" : "day";
		} else if (mode === "custom") {
			if (!from || !to) {
				return res.status(400).json({
					message: "from and to dates are required for custom mode.",
				});
			}
			start = new Date(from);
			start.setHours(0, 0, 0, 0);
			end = new Date(to);
			end.setHours(23, 59, 59, 999);
			if (isNaN(start.getTime()) || isNaN(end.getTime())) {
				return res
					.status(400)
					.json({ message: "Invalid date format." });
			}
			if (start > end) {
				return res
					.status(400)
					.json({ message: "from date must be before to date." });
			}
			grouping = getGroupingMode(start, end);
		} else {
			return res.status(400).json({ message: "Invalid mode." });
		}

		const rawData = await CallLogs.aggregate([
			{
				$match: {
					callerId,
					callDate: { $gte: start, $lte: end },
				},
			},

			{
				$lookup: {
					from: "campaignleads",
					localField: "campaignLeadId",
					foreignField: "_id",
					as: "campaignLead",
				},
			},

			{
				$unwind: "$campaignLead",
			},

			{
				$group: {
					_id:
						grouping === "hour"
							? {
									$hour: {
										date: "$callDate",
										timezone: "Asia/Kolkata",
									},
								}
							: {
									$dayOfWeek: {
										date: "$callDate",
										timezone: "Asia/Kolkata",
									},
								},

					totalCalls: { $sum: 1 },

					connected: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										CONNECTED_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},

					notConnected: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										NOT_CONNECTED_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},

					followUps: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										FOLLOW_UP_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},
				},
			},

			{
				$sort: { _id: 1 },
			},
		]);

		if (rawData.length === 0) {
			return res.status(200).json({
				success: true,
				data: {
					grouping,
					chartData: [],
					totals: {
						total: 0,
						connected: 0,
						notConnected: 0,
						followUps: 0,
					},
				},
			});
		}

		const chartData = rawData.map(item => ({
			label: buildLabel(item._id, grouping, start),
			groupValue: item._id,
			connected: item.connected,
			notConnected: item.notConnected,
			followUps: item.followUps,
		}));

		const totals = chartData.reduce(
			(acc, d) => ({
				total: acc.total + d.connected + d.notConnected + d.followUps,
				connected: acc.connected + d.connected,
				notConnected: acc.notConnected + d.notConnected,
				followUps: acc.followUps + d.followUps,
			}),
			{ total: 0, connected: 0, notConnected: 0, followUps: 0 }
		);

		return res.status(200).json({
			success: true,
			data: { grouping, chartData, totals },
		});
	} catch (err) {
		console.error("getCallerCallsChart error:", err);
		res.status(500).json({ message: "Failed to fetch calls chart data." });
	}
};

const getAdminDateRange = mode => {
	const nowIST = new Date(
		new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
	);
	const end = new Date(nowIST);
	end.setHours(23, 59, 59, 999);
	const start = new Date(nowIST);
	if (mode === "week") {
		const day = nowIST.getDay();
		const diffToMonday = day === 0 ? 6 : day - 1;
		start.setDate(nowIST.getDate() - diffToMonday);
	} else if (mode === "month") {
		start.setDate(1);
	}
	start.setHours(0, 0, 0, 0);
	return { start, end };
};

const getAdminGroupingMode = (from, to) => {
	const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
	if (diffDays <= 1) return "hour";
	if (diffDays <= 31) return "day";
	return "week";
};

const getAdminTotalLeads = dateFilter =>
	Lead.countDocuments({ isDeleted: { $ne: true }, ...dateFilter });

const getAdminAdmitted = dateFilter =>
	CampaignLead.countDocuments({
		isRemoved: { $ne: true },
		leadStatus: 55,
		updatedAt: {
			$gte: dateFilter.createdAt.$gte,
			$lte: dateFilter.createdAt.$lte,
		},
	});

const getAdminActiveCampaigns = dateFilter =>
	Campaign.countDocuments({ campaignStatus: "Active", ...dateFilter });

const getAdminCallerCount = () => User.countDocuments({ role: 2, status: 1 });

const getAdminTemperature = dateFilter =>
	CampaignLead.aggregate([
		{
			$match: {
				isRemoved: { $ne: true },
				updatedAt: {
					$gte: dateFilter.createdAt.$gte,
					$lte: dateFilter.createdAt.$lte,
				},
			},
		},
		{
			$group: {
				_id: null,
				hot: {
					$sum: {
						$cond: [
							{ $in: ["$leadStatus", HOT_LEAD_STATUSES] },
							1,
							0,
						],
					},
				},
				warm: {
					$sum: {
						$cond: [
							{ $in: ["$leadStatus", WARM_LEAD_STATUSES] },
							1,
							0,
						],
					},
				},
				cold: {
					$sum: {
						$cond: [
							{ $in: ["$leadStatus", COLD_LEAD_STATUSES] },
							1,
							0,
						],
					},
				},
			},
		},
	]);

const getAdminStagePipeline = (dateFilter, campaignFilter) =>
	CampaignLead.aggregate([
		{
			$match: {
				isRemoved: { $ne: true },
				...(campaignFilter ? { campaignId: campaignFilter } : {}),
			},
		},
		{
			$lookup: {
				from: "campaigns",
				localField: "campaignId",
				foreignField: "_id",
				as: "campaign",
			},
		},
		{ $unwind: "$campaign" },
		{
			$match: {
				"campaign.createdAt": {
					$gte: dateFilter.createdAt.$gte,
					$lte: dateFilter.createdAt.$lte,
				},
			},
		},
		{ $group: { _id: "$stage", count: { $sum: 1 } } },
		{ $sort: { _id: 1 } },
	]);

const getAdminLeadsByStatus = dateFilter =>
	CampaignLead.aggregate([
		{
			$match: {
				isRemoved: { $ne: true },
			},
		},
		{
			$lookup: {
				from: "campaigns",
				localField: "campaignId",
				foreignField: "_id",
				as: "campaign",
			},
		},
		{ $unwind: "$campaign" },
		{
			$match: {
				"campaign.createdAt": {
					$gte: dateFilter.createdAt.$gte,
					$lte: dateFilter.createdAt.$lte,
				},
			},
		},
		{ $group: { _id: "$leadStatus", count: { $sum: 1 } } },
		{ $sort: { _id: 1 } },
	]);

const getAdminRecentLeads = () =>
	CampaignLead.aggregate([
		{
			$match: {
				isRemoved: { $ne: true },
			},
		},

		{
			$lookup: {
				from: "leads",
				localField: "leadId",
				foreignField: "_id",
				as: "lead",
			},
		},

		{
			$unwind: "$lead",
		},

		{
			$match: {
				"lead.isDeleted": { $ne: true },
			},
		},

		{
			$project: {
				firstName: "$lead.firstName",
				middleName: "$lead.middleName",
				lastName: "$lead.lastName",
				schoolName: "$lead.schoolName",
				class: "$lead.class",
				sourceOfLead: "$lead.sourceOfLead",
				leadStatus: 1,
				createdAt: "$lead.createdAt",
			},
		},

		{
			$sort: {
				createdAt: -1,
			},
		},

		{
			$limit: 5,
		},
	]);

const getAdminTopCallers = callDateFilter =>
	CallLogs.aggregate([
		{ $match: callDateFilter },
		{
			$group: {
				_id: "$callerId",
				totalCalls: { $sum: 1 },
			},
		},
		{ $match: { totalCalls: { $gt: 0 } } },
		{ $sort: { totalCalls: -1 } },
		{ $limit: 5 },
		{
			$lookup: {
				from: "users",
				localField: "_id",
				foreignField: "_id",
				as: "callerInfo",
			},
		},
		{ $unwind: "$callerInfo" },
		{ $match: { "callerInfo.role": 2 } },
		{
			$project: {
				_id: 1,
				totalCalls: 1,
				name: {
					$trim: {
						input: {
							$concat: [
								"$callerInfo.firstName",
								" ",
								{ $ifNull: ["$callerInfo.lastName", ""] },
							],
						},
					},
				},
			},
		},
	]);

const getAdminLeadSources = dateFilter =>
	Lead.aggregate([
		{ $match: { isDeleted: { $ne: true }, ...dateFilter } },
		{ $group: { _id: "$sourceOfLead", count: { $sum: 1 } } },
		{ $sort: { count: -1 } },
		{ $limit: 8 },
	]);

const getAdminCampaignsList = dateFilter =>
	Campaign.find({ ...dateFilter }, { campaignName: 1 })
		.sort({ createdAt: -1 })
		.lean();

export const getAdminDashboard = async (req, res) => {
	try {
		const { campaignId, mode = "today", from, to, pipeline } = req.query;

		let start, end;

		if (mode === "custom") {
			if (!from || !to) {
				return res.status(400).json({
					message: "from and to dates are required for custom mode.",
				});
			}
			start = new Date(from);
			start.setHours(0, 0, 0, 0);
			end = new Date(to);
			end.setHours(23, 59, 59, 999);
			if (isNaN(start.getTime()) || isNaN(end.getTime())) {
				return res
					.status(400)
					.json({ message: "Invalid date format." });
			}
			if (start > end) {
				return res
					.status(400)
					.json({ message: "from date must be before to date." });
			}
		} else if (["today", "week", "month"].includes(mode)) {
			const range = getAdminDateRange(mode);
			start = range.start;
			end = range.end;
		} else {
			return res.status(400).json({ message: "Invalid mode." });
		}

		const dateFilter = { createdAt: { $gte: start, $lte: end } };
		const callDateFilter = { callDate: { $gte: start, $lte: end } };
		const campaignFilter =
			campaignId && mongoose.Types.ObjectId.isValid(campaignId)
				? new mongoose.Types.ObjectId(campaignId)
				: null;
		if (pipeline === "true") {
			const stagePipeline = await getAdminStagePipeline(
				dateFilter,
				campaignFilter
			);
			const stageMap = Object.fromEntries(
				stagePipeline.map(s => [s._id, s.count])
			);
			return res.status(200).json({
				success: true,
				data: {
					stagePipeline: [
						{ stage: 1, leads: stageMap[1] ?? 0 },
						{ stage: 2, leads: stageMap[2] ?? 0 },
						{ stage: 3, leads: stageMap[3] ?? 0 },
					],
				},
			});
		}
		const [
			totalLeads,
			admitted,
			activeCampaigns,
			callerCount,
			temperatureCounts,
			stagePipeline,
			leadsByStatus,
			recentLeads,
			topCallersRaw,
			leadSources,
			campaignsList,
		] = await Promise.all([
			getAdminTotalLeads(dateFilter),
			getAdminAdmitted(dateFilter),
			getAdminActiveCampaigns(dateFilter),
			getAdminCallerCount(),
			getAdminTemperature(dateFilter),
			getAdminStagePipeline(dateFilter, campaignFilter),
			getAdminLeadsByStatus(dateFilter),
			getAdminRecentLeads(),
			getAdminTopCallers(callDateFilter),
			getAdminLeadSources(dateFilter),
			getAdminCampaignsList(dateFilter),
		]);

		const conversionRate =
			totalLeads > 0
				? Math.round((admitted / totalLeads) * 1000) / 10
				: 0;

		const temp = temperatureCounts[0] ?? { hot: 0, warm: 0, cold: 0 };

		const stageMap = Object.fromEntries(
			stagePipeline.map(s => [s._id, s.count])
		);
		const stagePipelineResult = [
			{ stage: 1, leads: stageMap[1] ?? 0 },
			{ stage: 2, leads: stageMap[2] ?? 0 },
			{ stage: 3, leads: stageMap[3] ?? 0 },
		];

		const leadsByStatusResult = Object.fromEntries(
			leadsByStatus.map(s => [s._id, s.count])
		);

		const leadSourcesResult = leadSources
			.filter(s => s._id && s._id.trim() !== "")
			.map(s => ({
				source: s._id,
				count: s.count,
			}));

		const topCallersResult = topCallersRaw.map((c, i) => ({
			rank: i + 1,
			callerId: c._id,
			name: c.name,
			totalCalls: c.totalCalls,
		}));

		return res.status(200).json({
			success: true,
			data: {
				mode,
				totalLeads,
				admitted,
				conversionRate,
				activeCampaigns,
				callerCount,
				hot: temp.hot,
				warm: temp.warm,
				cold: temp.cold,
				stagePipeline: stagePipelineResult,
				leadsByStatus: leadsByStatusResult,
				recentLeads,
				topCallers: topCallersResult,
				leadSources: leadSourcesResult,
				campaigns: campaignsList,
			},
		});
	} catch (err) {
		console.error("getAdminDashboard error:", err);
		res.status(500).json({
			message: "Failed to fetch admin dashboard data.",
		});
	}
};

export const getAdminActivityChart = async (req, res) => {
	try {
		const { mode = "today", from, to } = req.query;

		let start, end, grouping;

		if (mode === "today" || mode === "week" || mode === "month") {
			const range = getAdminDateRange(mode);
			start = range.start;
			end = range.end;
			if (mode === "today") grouping = "hour";
			else if (mode === "week") grouping = "day";
			else grouping = "month_week";
		} else if (mode === "custom") {
			if (!from || !to) {
				return res.status(400).json({
					message: "from and to dates are required for custom mode.",
				});
			}
			start = new Date(from);
			start.setHours(0, 0, 0, 0);
			end = new Date(to);
			end.setHours(23, 59, 59, 999);
			if (isNaN(start.getTime()) || isNaN(end.getTime())) {
				return res
					.status(400)
					.json({ message: "Invalid date format." });
			}
			if (start > end) {
				return res
					.status(400)
					.json({ message: "from date must be before to date." });
			}
			grouping = getAdminGroupingMode(start, end);
		} else {
			return res.status(400).json({ message: "Invalid mode." });
		}

		const groupId =
			grouping === "hour"
				? { $hour: { date: "$callDate", timezone: "Asia/Kolkata" } }
				: grouping === "day"
					? {
							$dayOfWeek: {
								date: "$callDate",
								timezone: "Asia/Kolkata",
							},
						}
					: grouping === "month_week"
						? {
								$ceil: {
									$divide: [
										{
											$dayOfMonth: {
												date: "$callDate",
												timezone: "Asia/Kolkata",
											},
										},
										7,
									],
								},
							}
						: {
								$week: {
									date: "$callDate",
									timezone: "Asia/Kolkata",
								},
							};

		const growthGroupId =
			grouping === "hour"
				? { $hour: { date: "$createdAt", timezone: "Asia/Kolkata" } }
				: grouping === "day"
					? {
							$dayOfWeek: {
								date: "$createdAt",
								timezone: "Asia/Kolkata",
							},
						}
					: grouping === "month_week"
						? {
								$ceil: {
									$divide: [
										{
											$dayOfMonth: {
												date: "$createdAt",
												timezone: "Asia/Kolkata",
											},
										},
										7,
									],
								},
							}
						: {
								$week: {
									date: "$createdAt",
									timezone: "Asia/Kolkata",
								},
							};

		const activityRaw = await CallLogs.aggregate([
			{ $match: { callDate: { $gte: start, $lte: end } } },
			{
				$lookup: {
					from: "campaignleads",
					localField: "campaignLeadId",
					foreignField: "_id",
					as: "campaignLead",
				},
			},
			{
				$unwind: "$campaignLead",
			},
			{
				$group: {
					_id: groupId,
					connected: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										CONNECTED_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},
					notConnected: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										NOT_CONNECTED_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},
					followUps: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatusAfterCall",
										FOLLOW_UP_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},
				},
			},
			{ $sort: { _id: 1 } },
		]);

		let growthRaw;

		if (mode === "month") {
			const sixMonthsAgo = new Date(
				new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
			);
			sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
			sixMonthsAgo.setDate(1);
			sixMonthsAgo.setHours(0, 0, 0, 0);

			growthRaw = await Lead.aggregate([
				{
					$match: {
						isDeleted: { $ne: true },
						createdAt: { $gte: sixMonthsAgo },
					},
				},
				{
					$group: {
						_id: {
							year: {
								$year: {
									date: "$createdAt",
									timezone: "Asia/Kolkata",
								},
							},
							month: {
								$month: {
									date: "$createdAt",
									timezone: "Asia/Kolkata",
								},
							},
						},
						count: { $sum: 1 },
					},
				},
				{ $sort: { "_id.year": 1, "_id.month": 1 } },
			]);
		} else {
			growthRaw = await Lead.aggregate([
				{
					$match: {
						isDeleted: { $ne: true },
						createdAt: { $gte: start, $lte: end },
					},
				},
				{ $group: { _id: growthGroupId, count: { $sum: 1 } } },
				{ $sort: { _id: 1 } },
			]);
		}

		const MONTH_NAMES = [
			"Jan",
			"Feb",
			"Mar",
			"Apr",
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep",
			"Oct",
			"Nov",
			"Dec",
		];

		const buildActivityLabel = id => {
			if (grouping === "hour") return HOUR_LABELS[id] ?? `${id}:00`;
			if (grouping === "day") return DAY_LABELS[id] ?? `Day ${id}`;
			if (grouping === "month_week") return `W${id}`;
			const weekNum =
				id -
				Math.floor(start.getTime() / (1000 * 60 * 60 * 24 * 7)) +
				1;
			return `Week ${weekNum > 0 ? weekNum : 1}`;
		};

		if (activityRaw.length === 0) {
			let growthData = [];
			if (mode === "month") {
				let cumulative = 0;
				growthData = growthRaw.map(item => {
					cumulative += item.count;
					return {
						label: MONTH_NAMES[(item._id.month - 1) % 12],
						value: cumulative,
					};
				});
			} else {
				let cumulative = 0;
				growthData = growthRaw.map(item => {
					cumulative += item.count;
					return {
						label: buildActivityLabel(item._id),
						value: cumulative,
					};
				});
			}
			return res.status(200).json({
				success: true,
				data: { grouping, activityData: [], growthData },
			});
		}

		const activityData = activityRaw.map(item => ({
			label: buildActivityLabel(item._id),
			groupValue: item._id,
			connected: item.connected,
			notConnected: item.notConnected,
			followUps: item.followUps,
		}));

		let growthData;
		if (mode === "month") {
			let cumulative = 0;
			growthData = growthRaw.map(item => {
				cumulative += item.count;
				return {
					label: MONTH_NAMES[(item._id.month - 1) % 12],
					value: cumulative,
				};
			});
		} else {
			let cumulative = 0;
			growthData = growthRaw.map(item => {
				cumulative += item.count;
				return {
					label: buildActivityLabel(item._id),
					value: cumulative,
				};
			});
		}

		return res.status(200).json({
			success: true,
			data: { grouping, activityData, growthData },
		});
	} catch (err) {
		console.error("getAdminActivityChart error:", err);
		res.status(500).json({
			message: "Failed to fetch activity chart data.",
		});
	}
};

export const getAdminActivityChartDetails = async (req, res) => {
	try {
		const {
			mode = "today",
			from,
			to,
			groupValue,
			page = 1,
			limit = 10,
		} = req.query;

		let start, end, grouping;

		if (["today", "week", "month"].includes(mode)) {
			const range = getAdminDateRange(mode);
			start = range.start;
			end = range.end;
			if (mode === "today") grouping = "hour";
			else if (mode === "week") grouping = "day";
			else grouping = "month_week";
		} else if (mode === "custom") {
			if (!from || !to)
				return res
					.status(400)
					.json({ message: "from and to required." });
			start = new Date(from);
			start.setHours(0, 0, 0, 0);
			end = new Date(to);
			end.setHours(23, 59, 59, 999);
			if (isNaN(start.getTime()) || isNaN(end.getTime()))
				return res.status(400).json({ message: "Invalid date." });
			if (start > end)
				return res
					.status(400)
					.json({ message: "from must be before to." });
			grouping = getAdminGroupingMode(start, end);
		} else {
			return res.status(400).json({ message: "Invalid mode." });
		}

		const pageNum = Math.max(1, parseInt(page));
		const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
		const skip = (pageNum - 1) * limitNum;
		const gv = parseInt(groupValue);

		const groupExpr =
			grouping === "hour"
				? { $hour: { date: "$callDate", timezone: "Asia/Kolkata" } }
				: grouping === "day"
					? {
							$dayOfWeek: {
								date: "$callDate",
								timezone: "Asia/Kolkata",
							},
						}
					: grouping === "month_week"
						? {
								$ceil: {
									$divide: [
										{
											$dayOfMonth: {
												date: "$callDate",
												timezone: "Asia/Kolkata",
											},
										},
										7,
									],
								},
							}
						: {
								$week: {
									date: "$callDate",
									timezone: "Asia/Kolkata",
								},
							};

		const basePipeline = [
			{ $match: { callDate: { $gte: start, $lte: end } } },
			{
				$lookup: {
					from: "campaignleads",
					localField: "campaignLeadId",
					foreignField: "_id",
					as: "campaignLead",
				},
			},
			{ $unwind: "$campaignLead" },
			{ $match: { $expr: { $eq: [groupExpr, gv] } } },
		];

		const countResult = await CallLogs.aggregate([
			...basePipeline,
			{ $count: "total" },
		]);
		const total = countResult[0]?.total ?? 0;

		const calls = await CallLogs.aggregate([
			...basePipeline,
			{ $sort: { callDate: 1 } },
			{ $skip: skip },
			{ $limit: limitNum },
			{
				$project: {
					leadId: "$campaignLead.leadId",
					campaignId: "$campaignLead.campaignId",
					leadStatusAfterCall: 1,
					callDate: 1,
				},
			},
		]);

		const allLeadIds = calls.map(c => c.leadId).filter(Boolean);
		const allCampaignIds = calls.map(c => c.campaignId).filter(Boolean);

		const [leadsMap, campaignsMap] = await Promise.all([
			getLeadsMap(allLeadIds),
			getCampaignsMap(allCampaignIds),
		]);

		const details = calls.map(call => {
			const lead = leadsMap[call.leadId?.toString()];
			const campaign = campaignsMap[call.campaignId?.toString()];
			const leadName = lead
				? [lead.firstName, lead.middleName, lead.lastName]
						.filter(Boolean)
						.join(" ")
				: "Unknown";
			return {
				leadName,
				campaign: campaign?.campaignName ?? "Unknown",
				status: CONNECTED_STATUSES.includes(call.leadStatusAfterCall)
					? "Connected"
					: FOLLOW_UP_STATUSES.includes(call.leadStatusAfterCall) ||
						  call.leadStatusAfterCall === 15
						? "Follow-up"
						: "Not Connected",
				actualStatus: call.leadStatusAfterCall,
				time: formatCallTime(call.callDate),
			};
		});

		return res.status(200).json({
			success: true,
			data: {
				details,
				total,
				page: pageNum,
				totalPages: Math.ceil(total / limitNum),
				limit: limitNum,
			},
		});
	} catch (err) {
		console.error("getAdminActivityChartDetails error:", err);
		res.status(500).json({ message: "Failed to fetch details." });
	}
};

export const getCallerCallsChartDetails = async (req, res) => {
	try {
		const callerId = new mongoose.Types.ObjectId(req.user._id);
		const {
			mode = "today",
			from,
			to,
			groupValue,
			page = 1,
			limit = 15,
		} = req.query;

		let start, end, grouping;

		if (mode === "today" || mode === "week") {
			const range = getCallerDateRange(mode);
			start = range.start;
			end = range.end;
			grouping = mode === "today" ? "hour" : "day";
		} else if (mode === "custom") {
			if (!from || !to)
				return res
					.status(400)
					.json({ message: "from and to required." });
			start = new Date(from);
			start.setHours(0, 0, 0, 0);
			end = new Date(to);
			end.setHours(23, 59, 59, 999);
			if (isNaN(start.getTime()) || isNaN(end.getTime()))
				return res.status(400).json({ message: "Invalid date." });
			if (start > end)
				return res
					.status(400)
					.json({ message: "from must be before to." });
			grouping = getGroupingMode(start, end);
		} else {
			return res.status(400).json({ message: "Invalid mode." });
		}

		const pageNum = Math.max(1, parseInt(page));
		const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
		const skip = (pageNum - 1) * limitNum;
		const gv = parseInt(groupValue);

		const groupExpr =
			grouping === "hour"
				? { $hour: { date: "$callDate", timezone: "Asia/Kolkata" } }
				: grouping === "day"
					? {
							$dayOfWeek: {
								date: "$callDate",
								timezone: "Asia/Kolkata",
							},
						}
					: {
							$week: {
								date: "$callDate",
								timezone: "Asia/Kolkata",
							},
						};

		const basePipeline = [
			{ $match: { callerId, callDate: { $gte: start, $lte: end } } },
			{
				$lookup: {
					from: "campaignleads",
					localField: "campaignLeadId",
					foreignField: "_id",
					as: "campaignLead",
				},
			},
			{ $unwind: "$campaignLead" },
			{ $match: { $expr: { $eq: [groupExpr, gv] } } },
		];

		const countResult = await CallLogs.aggregate([
			...basePipeline,
			{ $count: "total" },
		]);
		const total = countResult[0]?.total ?? 0;

		const calls = await CallLogs.aggregate([
			...basePipeline,
			{ $sort: { callDate: 1 } },
			{ $skip: skip },
			{ $limit: limitNum },
			{
				$project: {
					leadId: "$campaignLead.leadId",
					campaignId: "$campaignLead.campaignId",
					leadStatusAfterCall: 1,
					callDate: 1,
				},
			},
		]);

		const allLeadIds = calls.map(c => c.leadId).filter(Boolean);
		const allCampaignIds = calls.map(c => c.campaignId).filter(Boolean);

		const [leadsMap, campaignsMap] = await Promise.all([
			getLeadsMap(allLeadIds),
			getCampaignsMap(allCampaignIds),
		]);

		const details = calls.map(call => {
			const lead = leadsMap[call.leadId?.toString()];
			const campaign = campaignsMap[call.campaignId?.toString()];
			const leadName = lead
				? [lead.firstName, lead.middleName, lead.lastName]
						.filter(Boolean)
						.join(" ")
				: "Unknown";
			return {
				leadName,
				campaign: campaign?.campaignName ?? "Unknown",
				status: CONNECTED_STATUSES.includes(call.leadStatusAfterCall)
					? "Connected"
					: FOLLOW_UP_STATUSES.includes(call.leadStatusAfterCall) ||
						  call.leadStatusAfterCall === 15
						? "Follow-up"
						: "Not Connected",
				actualStatus: call.leadStatusAfterCall,
				time: formatCallTime(call.callDate),
			};
		});

		return res.status(200).json({
			success: true,
			data: {
				details,
				total,
				page: pageNum,
				totalPages: Math.ceil(total / limitNum),
				limit: limitNum,
			},
		});
	} catch (err) {
		console.error("getCallerCallsChartDetails error:", err);
		res.status(500).json({ message: "Failed to fetch details." });
	}
};
