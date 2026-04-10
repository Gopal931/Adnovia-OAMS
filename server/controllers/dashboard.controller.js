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
} from "../constants/index.js";

const getAssignedCampaignsCount = callerId =>
	Campaign.countDocuments({
		assignedToCaller: { $in: [callerId] },
		campaignStatus: "Active",
	});

const getTotalLeadsCount = callerId =>
	Lead.countDocuments({
		assignedCaller: callerId,
		isDeleted: { $ne: true },
	});

const getPendingFollowUpsCount = callerId =>
	Lead.countDocuments({
		assignedCaller: callerId,
		isDeleted: { $ne: true },
		leadStatus: { $in: FOLLOW_UP_STATUSES },
	});

const getLeadsByStatus = callerId =>
	Lead.aggregate([
		{
			$match: {
				assignedCaller: callerId,
				isDeleted: { $ne: true },
			},
		},
		{
			$group: {
				_id: "$leadStatus",
				count: { $sum: 1 },
			},
		},
		{ $sort: { _id: 1 } },
	]);

const getRecentLeads = callerId =>
	Lead.find(
		{
			assignedCaller: callerId,
			isDeleted: { $ne: true },
			lastCallDate: { $ne: null },
		},
		{
			firstName: 1,
			middleName: 1,
			lastName: 1,
			leadStatus: 1,
			lastCallDate: 1,
			campaignId: 1,
		}
	)
		.populate("campaignId", "campaignName")
		.sort({ lastCallDate: -1 })
		.limit(5)
		.lean();

const getDateRange = mode => {
	const nowIST = new Date(
		new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
	);

	const end = new Date(nowIST);
	end.setHours(23, 59, 59, 999);

	const start = new Date(nowIST);
	if (mode === "week") {
		start.setDate(nowIST.getDate() - 6);
	}
	start.setHours(0, 0, 0, 0);

	return { start, end };
};

const getGroupingMode = (from, to) => {
	const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
	if (diffDays <= 1) return "hour";
	if (diffDays <= 31) return "day";
	return "week";
};

const buildGroupStage = grouping => {
	const groupId = {
		hour: { $hour: { date: "$callDate", timezone: "Asia/Kolkata" } },
		day: { $dayOfWeek: { date: "$callDate", timezone: "Asia/Kolkata" } },
		week: { $week: { date: "$callDate", timezone: "Asia/Kolkata" } },
	}[grouping];

	return {
		$group: {
			_id: groupId,
			totalCalls: { $sum: 1 },
			connected: {
				$sum: {
					$cond: [
						{ $in: ["$leadStatusAfterCall", CONNECTED_STATUSES] },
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
						{ $in: ["$leadStatusAfterCall", FOLLOW_UP_STATUSES] },
						1,
						0,
					],
				},
			},
			calls: {
				$push: {
					leadId: "$leadId",
					campaignId: "$campaignId",
					leadStatusAfterCall: "$leadStatusAfterCall",
					callDate: "$callDate",
				},
			},
		},
	};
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

const buildChartData = (
	rawData,
	grouping,
	rangeStart,
	leadsMap,
	campaignsMap
) =>
	rawData.map(item => {
		const label = buildLabel(item._id, grouping, rangeStart);

		const details = item.calls
			.map(call => {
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
					status: CONNECTED_STATUSES.includes(
						call.leadStatusAfterCall
					)
						? "Connected"
						: FOLLOW_UP_STATUSES.includes(call.leadStatusAfterCall)
							? "Follow-up"
							: "Not Connected",
					time: formatCallTime(call.callDate),
				};
			})
			.sort(
				(a, b) =>
					new Date(`1970/01/01 ${a.time}`).getTime() -
					new Date(`1970/01/01 ${b.time}`).getTime()
			);

		return {
			label,
			totalCalls: item.totalCalls,
			connected: item.connected,
			notConnected: item.notConnected,
			followUps: item.followUps,
			details,
		};
	});

const calculateTotals = chartData =>
	chartData.reduce(
		(acc, d) => ({
			total: acc.total + d.totalCalls,
			connected: acc.connected + d.connected,
			notConnected: acc.notConnected + d.notConnected,
			followUps: acc.followUps + d.followUps,
		}),
		{ total: 0, connected: 0, notConnected: 0, followUps: 0 }
	);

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
			getAssignedCampaignsCount(callerId),
			getTotalLeadsCount(callerId),
			getPendingFollowUpsCount(callerId),
			getLeadsByStatus(callerId),
			getRecentLeads(callerId),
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
			const range = getDateRange(mode);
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
				return res.status(400).json({
					message: "from date must be before to date.",
				});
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
			buildGroupStage(grouping),
			{ $sort: { _id: 1 } },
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

		const allLeadIds = rawData
			.flatMap(d => d.calls.map(c => c.leadId))
			.filter(Boolean);

		const allCampaignIds = rawData
			.flatMap(d => d.calls.map(c => c.campaignId))
			.filter(Boolean);

		const [leadsMap, campaignsMap] = await Promise.all([
			getLeadsMap(allLeadIds),
			getCampaignsMap(allCampaignIds),
		]);

		const chartData = buildChartData(
			rawData,
			grouping,
			start,
			leadsMap,
			campaignsMap
		);

		const totals = calculateTotals(chartData);

		return res.status(200).json({
			success: true,
			data: { grouping, chartData, totals },
		});
	} catch (err) {
		console.error("getCallerCallsChart error:", err);
		res.status(500).json({ message: "Failed to fetch calls chart data." });
	}
};
