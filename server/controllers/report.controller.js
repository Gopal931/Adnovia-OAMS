import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { CampaignLead } from "../models/CampaignLead.js";
import { CallLogs } from "../models/CallLogs.js";
import User from "../models/User.js";
import {
	rolesValues,
	HOT_LEAD_STATUSES,
	WARM_LEAD_STATUSES,
	COLD_LEAD_STATUSES,
	FOLLOW_UP_CALL_STATUSES,
	CONNECTED_CALL_STATUSES,
	callingStatusValues,
} from "../constants/index.js";

const resolveCampaigns = async (campaignId, type, req) => {
	const q = {};

	if (req.user.role === rolesValues.Caller) {
		q.assignedToCaller = { $in: [req.user._id] };
		q.campaignStatus = "Active";
	}

	if (
		campaignId &&
		campaignId !== "all" &&
		mongoose.Types.ObjectId.isValid(campaignId)
	) {
		q._id = new mongoose.Types.ObjectId(campaignId);
	}

	if (type && type !== "All") {
		q.campaignType = type;
	}

	return Campaign.find(q)
		.select("_id campaignName campaignType assignedToCaller")
		.lean();
};

const buildCallDateFilter = (fromDate, toDate) => {
	if (!fromDate && !toDate) return {};
	const range = {};
	if (fromDate) range.$gte = new Date(fromDate + "T00:00:00.000Z");
	if (toDate) range.$lte = new Date(toDate + "T23:59:59.999Z");
	return { callDate: range };
};

const getAssignedCallerIds = campaigns => {
	const set = new Set();
	for (const c of campaigns) {
		for (const id of c.assignedToCaller ?? []) {
			set.add(id.toString());
		}
	}
	return [...set];
};

const buildCampaignLeadMatch = (campaignIds, extra = {}) => ({
	campaignId: { $in: campaignIds },
	isRemoved: { $ne: true },
	...extra,
});

const buildCallLogCampaignPipeline = ({
	campaignIds,
	callerIds = [],
	dateFilter = {},
	groupByCaller = false,
}) => [
	{
		$match: {
			...dateFilter,
			...(callerIds.length ? { callerId: { $in: callerIds } } : {}),
		},
	},
	{
		$lookup: {
			from: CampaignLead.collection.name,
			localField: "campaignLeadId",
			foreignField: "_id",
			as: "campaignLead",
		},
	},
	{ $unwind: "$campaignLead" },
	{
		$match: {
			"campaignLead.campaignId": { $in: campaignIds },
			"campaignLead.isRemoved": { $ne: true },
		},
	},
	{
		$group: {
			_id: groupByCaller ? "$callerId" : null,
			dialled: { $sum: 1 },
			connected: {
				$sum: {
					$cond: [
						{
							$in: [
								"$leadStatusAfterCall",
								CONNECTED_CALL_STATUSES,
							],
						},
						1,
						0,
					],
				},
			},
		},
	},
];

const getCampaignLeadTotal = async campaignIds => {
	if (!campaignIds.length) return 0;

	return CampaignLead.countDocuments(buildCampaignLeadMatch(campaignIds));
};

const getFilteredLeadIds = async (campaignIds, dateFilter) => {
	if (!Object.keys(dateFilter).length) return null;
	if (!campaignIds.length) return [];

	const calledLeadIds = await CallLogs.distinct("campaignLeadId", dateFilter);
	if (!calledLeadIds.length) return [];

	return CampaignLead.distinct("_id", {
		_id: { $in: calledLeadIds },
		campaignId: { $in: campaignIds },
		isRemoved: { $ne: true },
	});
};

export const getMemberPerformance = async (req, res) => {
	try {
		const { campaignId, type, fromDate, toDate } = req.query;

		const page = Math.max(1, Number(req.query.page) || 1);
		const bootcampPageNumber = Math.max(
			1,
			Number(req.query.bootcampPage) || page
		);
		const admissionPageNumber = Math.max(
			1,
			Number(req.query.admissionPage) || page
		);
		const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
		const bootcampSkip = (bootcampPageNumber - 1) * limit;
		const admissionSkip = (admissionPageNumber - 1) * limit;

		const campaigns = await resolveCampaigns(campaignId, type, req);
		if (!campaigns.length) {
			const empty = { rows: [], total: 0, page, pages: 0 };
			return res.status(200).json({
				success: true,
				data: { bootcamp: empty, admission: empty },
			});
		}

		const bootcampCampaigns = campaigns.filter(
			c => c.campaignType === "Bootcamp"
		);
		const admissionCampaigns = campaigns.filter(
			c => c.campaignType === "Admission"
		);
		const bootcampIds = bootcampCampaigns.map(c => c._id);
		const admissionIds = admissionCampaigns.map(c => c._id);
		const dateFilter = buildCallDateFilter(fromDate, toDate);

		const allBootcampCallerIds = getAssignedCallerIds(bootcampCampaigns);
		const allAdmissionCallerIds = getAssignedCallerIds(admissionCampaigns);

		const bootcampCallerObjIds = allBootcampCallerIds.map(
			id => new mongoose.Types.ObjectId(id)
		);
		const admissionCallerObjIds = allAdmissionCallerIds.map(
			id => new mongoose.Types.ObjectId(id)
		);

		const [bootcampFilteredLeadIds, admissionFilteredLeadIds] =
			await Promise.all([
				getFilteredLeadIds(bootcampIds, dateFilter),
				getFilteredLeadIds(admissionIds, dateFilter),
			]);

		const bootcampLeadIdMatch =
			bootcampFilteredLeadIds !== null
				? { _id: { $in: bootcampFilteredLeadIds } }
				: {};
		const admissionLeadIdMatch =
			admissionFilteredLeadIds !== null
				? { _id: { $in: admissionFilteredLeadIds } }
				: {};

		const [
			bootcampCallStats,
			bootcampLeadStats,
			admissionCallStats,
			admissionLeadStats,
		] = await Promise.all([
			bootcampCallerObjIds.length
				? CallLogs.aggregate(
						buildCallLogCampaignPipeline({
							campaignIds: bootcampIds,
							callerIds: bootcampCallerObjIds,
							dateFilter,
							groupByCaller: true,
						})
					)
				: Promise.resolve([]),

			bootcampCallerObjIds.length
				? CampaignLead.aggregate([
						{
							$match: buildCampaignLeadMatch(bootcampIds, {
								assignedCaller: { $in: bootcampCallerObjIds },
								...bootcampLeadIdMatch,
							}),
						},
						{
							$group: {
								_id: "$assignedCaller",
								interested: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													HOT_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								notInterested: {
									$sum: {
										$cond: [
											{
												$eq: [
													"$leadStatus",
													callingStatusValues.ConnectedNotInterested,
												],
											},
											1,
											0,
										],
									},
								},
							},
						},
					])
				: Promise.resolve([]),

			admissionCallerObjIds.length
				? CallLogs.aggregate(
						buildCallLogCampaignPipeline({
							campaignIds: admissionIds,
							callerIds: admissionCallerObjIds,
							dateFilter,
							groupByCaller: true,
						})
					)
				: Promise.resolve([]),

			admissionCallerObjIds.length
				? CampaignLead.aggregate([
						{
							$match: buildCampaignLeadMatch(admissionIds, {
								assignedCaller: { $in: admissionCallerObjIds },
								...admissionLeadIdMatch,
							}),
						},
						{
							$group: {
								_id: "$assignedCaller",
								hot: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													HOT_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								warm: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													WARM_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								cold: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													COLD_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								followUp: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													FOLLOW_UP_CALL_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
							},
						},
					])
				: Promise.resolve([]),
		]);

		const bootcampCallMap = Object.fromEntries(
			bootcampCallStats.map(r => [r._id.toString(), r])
		);
		const bootcampLeadMap = Object.fromEntries(
			bootcampLeadStats.map(r => [r._id.toString(), r])
		);
		const admissionCallMap = Object.fromEntries(
			admissionCallStats.map(r => [r._id.toString(), r])
		);
		const admissionLeadMap = Object.fromEntries(
			admissionLeadStats.map(r => [r._id.toString(), r])
		);

		const allBootcampRows = allBootcampCallerIds.map(callerId => ({
			callerId,
			dialled: bootcampCallMap[callerId]?.dialled ?? 0,
			connected: bootcampCallMap[callerId]?.connected ?? 0,
			interested: bootcampLeadMap[callerId]?.interested ?? 0,
			notInterested: bootcampLeadMap[callerId]?.notInterested ?? 0,
		}));

		const allAdmissionRows = allAdmissionCallerIds.map(callerId => ({
			callerId,
			dialled: admissionCallMap[callerId]?.dialled ?? 0,
			connected: admissionCallMap[callerId]?.connected ?? 0,
			hot: admissionLeadMap[callerId]?.hot ?? 0,
			warm: admissionLeadMap[callerId]?.warm ?? 0,
			cold: admissionLeadMap[callerId]?.cold ?? 0,
			followUp: admissionLeadMap[callerId]?.followUp ?? 0,
		}));

		allBootcampRows.sort((a, b) =>
			b.interested !== a.interested
				? b.interested - a.interested
				: b.dialled - a.dialled
		);

		allAdmissionRows.sort((a, b) =>
			b.hot !== a.hot ? b.hot - a.hot : b.dialled - a.dialled
		);

		const bootcampPage = allBootcampRows.slice(
			bootcampSkip,
			bootcampSkip + limit
		);
		const admissionPage = allAdmissionRows.slice(
			admissionSkip,
			admissionSkip + limit
		);

		const [bootcampWithCallers, admissionWithCallers] = await Promise.all([
			populateCallers(bootcampPage),
			populateCallers(admissionPage),
		]);

		return res.status(200).json({
			success: true,
			data: {
				bootcamp: {
					rows: bootcampWithCallers,
					total: allBootcampCallerIds.length,
					page: bootcampPageNumber,
					pages: Math.ceil(allBootcampCallerIds.length / limit),
				},
				admission: {
					rows: admissionWithCallers,
					total: allAdmissionCallerIds.length,
					page: admissionPageNumber,
					pages: Math.ceil(allAdmissionCallerIds.length / limit),
				},
			},
		});
	} catch (err) {
		console.error("getMemberPerformance error:", err);
		res.status(500).json({
			message: "Failed to fetch member performance report.",
		});
	}
};

export const getOverallReport = async (req, res) => {
	try {
		const { campaignId, type, fromDate, toDate } = req.query;

		const campaigns = await resolveCampaigns(campaignId, type, req);
		if (!campaigns.length) {
			return res.status(200).json({
				success: true,
				data: { bootcamp: null, admission: null },
			});
		}

		const bootcampCampaigns = campaigns.filter(
			c => c.campaignType === "Bootcamp"
		);
		const admissionCampaigns = campaigns.filter(
			c => c.campaignType === "Admission"
		);
		const bootcampIds = bootcampCampaigns.map(c => c._id);
		const admissionIds = admissionCampaigns.map(c => c._id);
		const dateFilter = buildCallDateFilter(fromDate, toDate);

		const [bootcampFilteredLeadIds, admissionFilteredLeadIds] =
			await Promise.all([
				getFilteredLeadIds(bootcampIds, dateFilter),
				getFilteredLeadIds(admissionIds, dateFilter),
			]);

		const bootcampLeadIdMatch =
			bootcampFilteredLeadIds !== null
				? { _id: { $in: bootcampFilteredLeadIds } }
				: {};
		const admissionLeadIdMatch =
			admissionFilteredLeadIds !== null
				? { _id: { $in: admissionFilteredLeadIds } }
				: {};

		const [
			bootcampCallAgg,
			bootcampLeadAgg,
			admissionCallAgg,
			admissionLeadAgg,
			bootcampTotalLeads,
			admissionTotalLeads,
		] = await Promise.all([
			bootcampIds.length
				? CallLogs.aggregate(
						buildCallLogCampaignPipeline({
							campaignIds: bootcampIds,
							dateFilter,
						})
					)
				: Promise.resolve([]),

			bootcampIds.length
				? CampaignLead.aggregate([
						{
							$match: buildCampaignLeadMatch(
								bootcampIds,
								bootcampLeadIdMatch
							),
						},
						{
							$group: {
								_id: null,
								interested: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													HOT_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								notInterested: {
									$sum: {
										$cond: [
											{
												$eq: [
													"$leadStatus",
													callingStatusValues.ConnectedNotInterested,
												],
											},
											1,
											0,
										],
									},
								},
							},
						},
					])
				: Promise.resolve([]),

			admissionIds.length
				? CallLogs.aggregate(
						buildCallLogCampaignPipeline({
							campaignIds: admissionIds,
							dateFilter,
						})
					)
				: Promise.resolve([]),

			admissionIds.length
				? CampaignLead.aggregate([
						{
							$match: buildCampaignLeadMatch(
								admissionIds,
								admissionLeadIdMatch
							),
						},
						{
							$group: {
								_id: null,
								hot: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													HOT_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								warm: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													WARM_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								cold: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													COLD_LEAD_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								followUp: {
									$sum: {
										$cond: [
											{
												$in: [
													"$leadStatus",
													FOLLOW_UP_CALL_STATUSES,
												],
											},
											1,
											0,
										],
									},
								},
								admitted: {
									$sum: {
										$cond: [
											{
												$eq: [
													"$leadStatus",
													callingStatusValues.Admitted,
												],
											},
											1,
											0,
										],
									},
								},
							},
						},
					])
				: Promise.resolve([]),
			getCampaignLeadTotal(bootcampIds),
			getCampaignLeadTotal(admissionIds),
		]);

		const bootcamp = bootcampIds.length
			? {
					totalLeads: bootcampTotalLeads,
					dialled: bootcampCallAgg[0]?.dialled ?? 0,
					connected: bootcampCallAgg[0]?.connected ?? 0,
					interested: bootcampLeadAgg[0]?.interested ?? 0,
					notInterested: bootcampLeadAgg[0]?.notInterested ?? 0,
				}
			: null;

		const admission = admissionIds.length
			? {
					totalLeads: admissionTotalLeads,
					dialled: admissionCallAgg[0]?.dialled ?? 0,
					connected: admissionCallAgg[0]?.connected ?? 0,
					hot: admissionLeadAgg[0]?.hot ?? 0,
					warm: admissionLeadAgg[0]?.warm ?? 0,
					cold: admissionLeadAgg[0]?.cold ?? 0,
					followUp: admissionLeadAgg[0]?.followUp ?? 0,
					admitted: admissionLeadAgg[0]?.admitted ?? 0,
				}
			: null;

		return res.status(200).json({
			success: true,
			data: { bootcamp, admission },
		});
	} catch (err) {
		console.error("getOverallReport error:", err);
		res.status(500).json({ message: "Failed to fetch overall report." });
	}
};

export const getLeadStatusReport = async (req, res) => {
	try {
		const { campaignId, type } = req.query;

		const campaigns = await resolveCampaigns(campaignId, type, req);
		if (!campaigns.length) {
			return res.status(200).json({
				success: true,
				data: {
					hot: 0,
					warm: 0,
					cold: 0,
					followUp: 0,
					wrongNumber: 0,
					notDialled: 0,
				},
			});
		}

		const campaignIds = campaigns.map(c => c._id);

		const [agg] = await CampaignLead.aggregate([
			{
				$match: buildCampaignLeadMatch(campaignIds),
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
					followUp: {
						$sum: {
							$cond: [
								{
									$in: [
										"$leadStatus",
										FOLLOW_UP_CALL_STATUSES,
									],
								},
								1,
								0,
							],
						},
					},
					wrongNumber: {
						$sum: {
							$cond: [
								{
									$eq: [
										"$leadStatus",
										callingStatusValues.WrongNumber,
									],
								},
								1,
								0,
							],
						},
					},
					notDialled: {
						$sum: {
							$cond: [
								{
									$eq: [
										"$leadStatus",
										callingStatusValues.New,
									],
								},
								1,
								0,
							],
						},
					},
				},
			},
		]);

		return res.status(200).json({
			success: true,
			data: {
				hot: agg?.hot ?? 0,
				warm: agg?.warm ?? 0,
				cold: agg?.cold ?? 0,
				followUp: agg?.followUp ?? 0,
				wrongNumber: agg?.wrongNumber ?? 0,
				notDialled: agg?.notDialled ?? 0,
			},
		});
	} catch (err) {
		console.error("getLeadStatusReport error:", err);
		res.status(500).json({
			message: "Failed to fetch lead status report.",
		});
	}
};

export const getSummaryStats = async (req, res) => {
	try {
		const { campaignId, type, fromDate, toDate } = req.query;

		const campaigns = await resolveCampaigns(campaignId, type, req);
		if (!campaigns.length) {
			return res.status(200).json({
				success: true,
				data: {
					totalLeads: 0,
					dialled: 0,
					connected: 0,
					interested: 0,
					hot: 0,
					warm: 0,
					admitted: 0,
					hasBootcamp: false,
					hasAdmission: false,
				},
			});
		}

		const allIds = campaigns.map(c => c._id);
		const bootcampIds = campaigns
			.filter(c => c.campaignType === "Bootcamp")
			.map(c => c._id);
		const admissionIds = campaigns
			.filter(c => c.campaignType === "Admission")
			.map(c => c._id);
		const dateFilter = buildCallDateFilter(fromDate, toDate);

		const filteredLeadIds = await getFilteredLeadIds(allIds, dateFilter);
		const leadIdMatch =
			filteredLeadIds !== null ? { _id: { $in: filteredLeadIds } } : {};

		const [callAgg, leadAgg, totalLeads] = await Promise.all([
			CallLogs.aggregate(
				buildCallLogCampaignPipeline({
					campaignIds: allIds,
					dateFilter,
				})
			),

			CampaignLead.aggregate([
				{
					$match: buildCampaignLeadMatch(allIds, leadIdMatch),
				},
				{
					$group: {
						_id: null,
						interested: {
							$sum: {
								$cond: [
									{ $in: ["$leadStatus", HOT_LEAD_STATUSES] },
									1,
									0,
								],
							},
						},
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
									{
										$in: [
											"$leadStatus",
											WARM_LEAD_STATUSES,
										],
									},
									1,
									0,
								],
							},
						},
						admitted: {
							$sum: {
								$cond: [
									{
										$eq: [
											"$leadStatus",
											callingStatusValues.Admitted,
										],
									},
									1,
									0,
								],
							},
						},
					},
				},
			]),
			getCampaignLeadTotal(allIds),
		]);

		return res.status(200).json({
			success: true,
			data: {
				totalLeads,
				dialled: callAgg[0]?.dialled ?? 0,
				connected: callAgg[0]?.connected ?? 0,
				interested: leadAgg[0]?.interested ?? 0,
				hot: leadAgg[0]?.hot ?? 0,
				warm: leadAgg[0]?.warm ?? 0,
				admitted: leadAgg[0]?.admitted ?? 0,
				hasBootcamp: bootcampIds.length > 0,
				hasAdmission: admissionIds.length > 0,
			},
		});
	} catch (err) {
		console.error("getSummaryStats error:", err);
		res.status(500).json({ message: "Failed to fetch summary stats." });
	}
};

const populateCallers = async rows => {
	if (!rows.length) return [];

	const callerIds = rows.map(r => r.callerId).filter(Boolean);
	if (!callerIds.length) return [];

	const callers = await User.find(
		{ _id: { $in: callerIds } },
		{ firstName: 1, lastName: 1, status: 1 }
	).lean();

	const callerMap = Object.fromEntries(
		callers.map(c => [c._id.toString(), c])
	);

	return rows.map(r => ({
		...r,
		caller: callerMap[r.callerId.toString()] ?? {
			_id: r.callerId,
			firstName: "Deleted",
			lastName: "User",
		},
	}));
};
