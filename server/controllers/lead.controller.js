import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";
import { leadValidationSchema } from "../validations/lead.validation.js";
import {
	activityLogActions,
	rolesValues,
	leadActivityActions,
} from "../constants/index.js";
import { logCampaignActivity, logLeadActivity } from "../utils/activityLog.js";
import { getSignedRecordingUrl } from "../utils/getSignedRecordingUrl.js";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { spacesClient } from "../config/spaces.js";
import { APP_CONFIG } from "../config/env.js";
import { CallLogs } from "../models/CallLogs.js";
import path from "path";
import { CampaignLead } from "../models/CampaignLead.js";
import { CampaignActivity } from "../models/CampaignActivity.js";
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const detectLeadChanges = (
	oldLead,
	body,
	callerChanged,
	oldCallerId,
	newCallerId
) => {
	const {
		firstName,
		middleName,
		lastName,
		studentMobile,
		parentMobile,
		whatsappNumber,
		city,
		class: classVal,
		stream,
		schoolName,
		sourceOfLead,
		contactPerson,
		marksObtained,
		dateOfTest,
		placeOfTest,
		interestedInEngineering,
		bootCampAttended,
	} = body;

	const changedFields = {};

	const strChanged = (oldVal, newVal) =>
		(oldVal ?? "") !== (newVal ?? "").trim();

	const check = (key, oldVal, newVal) => {
		if (oldVal !== newVal)
			changedFields[key] = { from: oldVal, to: newVal };
	};

	if (strChanged(oldLead.firstName, firstName))
		changedFields.firstName = {
			from: oldLead.firstName,
			to: firstName?.trim() ?? "",
		};

	if (strChanged(oldLead.middleName, middleName))
		changedFields.middleName = {
			from: oldLead.middleName,
			to: middleName?.trim() ?? "",
		};

	if (strChanged(oldLead.lastName, lastName))
		changedFields.lastName = {
			from: oldLead.lastName,
			to: lastName?.trim() ?? "",
		};

	if (strChanged(oldLead.city, city))
		changedFields.city = { from: oldLead.city, to: city?.trim() ?? "" };

	if (strChanged(oldLead.schoolName, schoolName))
		changedFields.schoolName = {
			from: oldLead.schoolName,
			to: schoolName?.trim() ?? "",
		};

	if (strChanged(oldLead.contactPerson, contactPerson))
		changedFields.contactPerson = {
			from: oldLead.contactPerson,
			to: contactPerson?.trim() ?? "",
		};

	if (strChanged(oldLead.placeOfTest, placeOfTest))
		changedFields.placeOfTest = {
			from: oldLead.placeOfTest,
			to: placeOfTest?.trim() ?? "",
		};

	if (
		sourceOfLead !== undefined &&
		sourceOfLead !== "" &&
		strChanged(oldLead.sourceOfLead, sourceOfLead)
	)
		changedFields.sourceOfLead = {
			from: oldLead.sourceOfLead,
			to: sourceOfLead?.trim() ?? "",
		};

	check("class", oldLead.class, classVal ?? "");
	check("stream", oldLead.stream, stream ?? "");

	if (strChanged(oldLead.studentMobile, studentMobile))
		changedFields.studentMobile = {
			from: oldLead.studentMobile,
			to: studentMobile?.trim() ?? "",
		};

	if (strChanged(oldLead.parentMobile, parentMobile))
		changedFields.parentMobile = {
			from: oldLead.parentMobile,
			to: parentMobile?.trim() ?? "",
		};

	if (strChanged(oldLead.whatsappNumber, whatsappNumber))
		changedFields.whatsappNumber = {
			from: oldLead.whatsappNumber,
			to: whatsappNumber?.trim() ?? "",
		};

	if ((oldLead.marksObtained ?? "") !== (marksObtained ?? ""))
		changedFields.marksObtained = {
			from: oldLead.marksObtained,
			to: marksObtained ?? null,
		};

	check(
		"interestedInEngineering",
		oldLead.interestedInEngineering,
		interestedInEngineering
	);
	check("bootCampAttended", oldLead.bootCampAttended, bootCampAttended);

	const oldDate = oldLead.dateOfTest
		? new Date(oldLead.dateOfTest).toISOString().slice(0, 10)
		: null;
	const newDate = dateOfTest
		? new Date(dateOfTest).toISOString().slice(0, 10)
		: null;
	if (oldDate !== newDate)
		changedFields.dateOfTest = { from: oldDate, to: newDate };

	if (callerChanged)
		changedFields.assignedCaller = { from: oldCallerId, to: newCallerId };

	return changedFields;
};

const validateLeads = leads => {
	const valid = [];
	const failed = [];

	for (const lead of leads) {
		const result = leadValidationSchema.safeParse(lead);
		if (result.success) {
			valid.push(result.data);
		} else {
			failed.push({
				data: lead,
				failedReason: result.error.issues
					.map(e => `${e.path.join(".")}: ${e.message}`)
					.join(", "),
			});
		}
	}

	return { valid, failed };
};

const getSessionUploadedCount = async (campaignId, uploadSessionId) => {
	const ops = await Operation.find(
		{ campaignId, uploadSessionId, status: "completed" },
		{ leadIds: 1 }
	);
	return ops.reduce((sum, op) => sum + (op.leadIds?.length ?? 0), 0);
};

export const createUploadSession = async (req, res) => {
	try {
		const uploadSessionId = new mongoose.Types.ObjectId();
		return res.status(200).json({ uploadSessionId });
	} catch (err) {
		console.error("createUploadSession error:", err);
		res.status(500).json({ message: "Failed to create upload session." });
	}
};

export const uploadLead = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { leads, batchNumber, totalBatches, uploadSessionId } = req.body;

		const isGlobal = campaignId === "global";

		if (!isGlobal && !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Invalid campaign ID provided.",
			});
		}

		if (!batchNumber || !totalBatches) {
			return res.status(400).json({
				message: "Something went wrong. Please try uploading again.",
			});
		}

		if (
			!uploadSessionId ||
			!mongoose.Types.ObjectId.isValid(uploadSessionId)
		) {
			return res.status(400).json({
				message: "Invalid upload session. Please try uploading again.",
			});
		}

		let campaign = null;

		if (!isGlobal) {
			campaign = await Campaign.findById(campaignId);

			if (!campaign) {
				return res.status(404).json({ message: "Campaign not found." });
			}

			if (campaign.campaignStatus === "Inactive") {
				return res
					.status(400)
					.json({ message: "Campaign is inactive." });
			}
		}

		if (!Array.isArray(leads) || leads.length === 0) {
			return res.status(400).json({
				message:
					"No leads found in this batch. Please check your file and try again.",
			});
		}

		const existingOperation = await Operation.findOne({
			campaignId: isGlobal
				? null
				: new mongoose.Types.ObjectId(campaignId),
			batchNumber,
			uploadSessionId,
			status: { $in: ["completed", "failed"] },
		});

		if (existingOperation) {
			const sessionUploaded = await getSessionUploadedCount(
				isGlobal ? null : new mongoose.Types.ObjectId(campaignId),
				uploadSessionId
			);
			const existingFailedLeads = await FailedLead.find(
				{ operationId: existingOperation._id },
				{ data: 1, failedReason: 1 }
			);
			return res.status(200).json({
				success: true,
				saved: existingOperation.leadIds?.length ?? 0,
				failed: existingFailedLeads.length,
				batchNumber,
				totalBatches,
				skipped: true,
				sessionUploaded,
				failedLeads: existingFailedLeads.map(f => ({
					data: f.data,
					failedReason: f.failedReason,
				})),
			});
		}

		const operation = await Operation.create({
			campaignId: isGlobal
				? null
				: new mongoose.Types.ObjectId(campaignId),
			uploadedBy: req.user._id,
			uploadSessionId,
			batchNumber,
			totalBatches,
			totalLeads: leads.length,
			status: "pending",
		});

		const { valid: zodValid, failed: zodFailed } = validateLeads(leads);

		const cleanLeads = zodValid.map(lead => ({
			...lead,
			firstName: lead.firstName?.trim().toLowerCase(),
			middleName: lead.middleName?.trim().toLowerCase(),
			lastName: lead.lastName?.trim().toLowerCase(),
		}));

		const mappedLeads = cleanLeads.map(lead => ({
			...lead,
		}));

		let insertedLeads = [];
		let duplicateLeads = [];
		let writeErrors = [];
		try {
			insertedLeads = await Lead.insertMany(mappedLeads, {
				ordered: false,
			});
		} catch (err) {
			if (err.name === "MongoBulkWriteError") {
				insertedLeads = err.insertedDocs ?? [];
				for (const we of err.writeErrors ?? []) {
					const code = we.code ?? we.err?.code ?? we.toJSON?.()?.code;
					if (code === 11000) {
						duplicateLeads.push(mappedLeads[we.index]);
					} else {
						writeErrors.push(we);
					}
				}
			} else {
				throw err;
			}
		}

		let reusedLeads = [];
		let failedDuplicateDocs = [];

		if (duplicateLeads.length > 0) {
			if (isGlobal) {
				for (const dup of duplicateLeads) {
					failedDuplicateDocs.push({
						data: dup,
						failedReason: "Lead already exists in this plateform.",
					});
				}
			} else {
				const duplicateQueries = duplicateLeads.map(l => ({
					studentMobile: l.studentMobile,
					parentMobile: l.parentMobile,
					whatsappNumber: l.whatsappNumber,
					firstName: l.firstName,
				}));

				const existingGlobalLeads = await Lead.find({
					$or: duplicateQueries,
					isDeleted: { $ne: true },
				}).select(
					"_id studentMobile parentMobile whatsappNumber  firstName "
				);

				const insertedLeadIds = new Set(
					insertedLeads.map(l => l._id.toString())
				);

				const existingLeadIds = existingGlobalLeads
					.filter(l => !insertedLeadIds.has(l._id.toString()))
					.map(l => l._id);

				const existingLinks = await CampaignLead.find(
					{
						campaignId: new mongoose.Types.ObjectId(campaignId),
						leadId: { $in: existingLeadIds },
						isRemoved: { $ne: true },
					},
					{ leadId: 1 }
				);

				const alreadyInCampaignLeadIds = new Set(
					existingLinks.map(link => link.leadId.toString())
				);

				const uniqueReusedLeadIds = new Set();

				for (const dup of duplicateLeads) {
					const globalMatch = existingGlobalLeads.find(
						l =>
							l.studentMobile === dup.studentMobile &&
							l.parentMobile === dup.parentMobile &&
							l.whatsappNumber === dup.whatsappNumber &&
							l.firstName === dup.firstName
					);
					const globalIdStr = globalMatch?._id?.toString();

					if (!globalIdStr) {
						failedDuplicateDocs.push({
							data: dup,
							failedReason: "Duplicate lead error.",
						});
						continue;
					}

					if (insertedLeadIds.has(globalIdStr)) {
						failedDuplicateDocs.push({
							data: dup,
							failedReason:
								"Duplicate lead in the same upload operation.",
						});
					} else if (alreadyInCampaignLeadIds.has(globalIdStr)) {
						failedDuplicateDocs.push({
							data: dup,
							failedReason:
								"Lead already exists in this campaign.",
						});
					} else {
						if (!uniqueReusedLeadIds.has(globalIdStr)) {
							uniqueReusedLeadIds.add(globalIdStr);
							reusedLeads.push({
								_id: new mongoose.Types.ObjectId(globalIdStr),
							});
						} else {
							failedDuplicateDocs.push({
								data: dup,
								failedReason:
									"Duplicate lead in the same upload operation.",
							});
						}
					}
				}
			}
		}

		const failedDocs = [
			...zodFailed.map(({ data, failedReason }) => ({
				campaignId: isGlobal
					? null
					: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data,
				failedReason,
			})),
			...writeErrors.map(e => ({
				campaignId: isGlobal
					? null
					: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data: mappedLeads[e.index],
				failedReason: e.errmsg || "Database write error",
			})),
			...failedDuplicateDocs.map(({ data, failedReason }) => ({
				campaignId: isGlobal
					? null
					: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data,
				failedReason,
			})),
		];

		if (failedDocs.length > 0) {
			try {
				await FailedLead.insertMany(failedDocs, { ordered: false });
			} catch (failErr) {
				console.error("Failed to save failed leads:", failErr.message);
			}
		}

		if (insertedLeads.length === 0 && reusedLeads.length === 0) {
			await Operation.findByIdAndUpdate(operation._id, {
				status: "failed",
				failedReason:
					"All leads failed — validation or duplicate errors",
			});

			if (batchNumber === totalBatches) {
				const queryId = isGlobal
					? null
					: new mongoose.Types.ObjectId(campaignId);
				const totalFailed = await FailedLead.countDocuments({
					campaignId: queryId,
					uploadSessionId,
				});

				if (!isGlobal) {
					await logCampaignActivity({
						createdBy: req.user,
						action: activityLogActions.LEAD_BATCH_UPLOADED,
						summary: `${req.user.firstName} tried uploading to "${campaign.campaignName}" — all ${totalFailed} lead${totalFailed !== 1 ? "s" : ""} failed`,
						campaignId: new mongoose.Types.ObjectId(campaignId),
						metadata: {
							totalSaved: 0,
							totalFailed,
							uploadSessionId,
						},
					});
				} else {
					await logLeadActivity({
						createdBy: req.user,
						action: leadActivityActions.LEAD_UPLOADED,
						summary: `${req.user.firstName} tried uploading ${totalFailed} lead${totalFailed !== 1 ? "s" : ""} to the platform — leads already exist`,
						leadId: null,
						metadata: {
							uploadSessionId,
							isGlobal: true,
							totalCreated: 0,
							totalFailed,
						},
					});
				}
			}

			const sessionUploaded = await getSessionUploadedCount(
				isGlobal ? null : new mongoose.Types.ObjectId(campaignId),
				uploadSessionId
			);
			return res.status(200).json({
				success: true,
				saved: 0,
				failed: failedDocs.length,
				batchNumber,
				totalBatches,
				sessionUploaded,
				failedLeads: failedDocs.map(f => ({
					data: f.data,
					failedReason: f.failedReason,
				})),
			});
		}

		const allProcessedLeadIds = [
			...insertedLeads.map(l => l._id),
			...reusedLeads.map(l => l._id),
		];

		await Operation.findByIdAndUpdate(operation._id, {
			status: "completed",
			leadIds: allProcessedLeadIds,
		});
		if (!isGlobal) {
			const newLeadDocs = insertedLeads.map(lead => ({
				leadId: lead._id,
				campaignId: new mongoose.Types.ObjectId(campaignId),
				sourceType: "new",
			}));

			const reusedLeadDocs = reusedLeads.map(lead => ({
				leadId: lead._id,
				campaignId: new mongoose.Types.ObjectId(campaignId),
				sourceType: "reused",
			}));

			const campaignLeadDocs = [...newLeadDocs, ...reusedLeadDocs];

			if (campaignLeadDocs.length > 0) {
				try {
					await CampaignLead.insertMany(campaignLeadDocs, {
						ordered: false,
					});
				} catch (err) {
					console.error(
						"Failed to create CampaignLead links:",
						err.message
					);
				}
			}
		}

		if (!isGlobal) {
			try {
				await Campaign.findByIdAndUpdate(campaignId, {
					$inc: {
						leadCount: insertedLeads.length + reusedLeads.length,
					},
				});
			} catch (err) {
				console.error("Failed to update leadCount:", err.message);
			}
		}

		console.log(
			`Batch ${batchNumber}/${totalBatches} done — ${insertedLeads.length} new, ${reusedLeads.length} reused, ${failedDocs.length} failed`
		);

		if (batchNumber === totalBatches && !isGlobal) {
			const queryId = new mongoose.Types.ObjectId(campaignId);

			const ops = await Operation.find({
				campaignId: queryId,
				uploadSessionId,
				status: "completed",
			});

			const totalSaved = ops.reduce(
				(sum, op) => sum + (op.leadIds?.length ?? 0),
				0
			);

			const totalFailed = await FailedLead.countDocuments({
				campaignId: queryId,
				uploadSessionId,
			});

			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_BATCH_UPLOADED,
				summary: `${req.user.firstName} uploaded ${totalSaved} lead${totalSaved !== 1 ? "s" : ""} to "${campaign.campaignName}"`,
				campaignId: queryId,
				metadata: {
					totalSaved,
					totalFailed,
					uploadSessionId,
				},
			});
		}

		if (batchNumber === totalBatches) {
			const queryId = isGlobal
				? null
				: new mongoose.Types.ObjectId(campaignId);

			const sessionOps = await Operation.find({
				campaignId: queryId,
				uploadSessionId,
				status: "completed",
			});

			const allSessionLeadIds = sessionOps.flatMap(
				op => op.leadIds ?? []
			);

			const totalCreated = isGlobal
				? allSessionLeadIds.length
				: await CampaignLead.countDocuments({
						campaignId: new mongoose.Types.ObjectId(campaignId),
						leadId: { $in: allSessionLeadIds },
						sourceType: "new",
					});

			const totalFailed = await FailedLead.countDocuments({
				campaignId: queryId,
				uploadSessionId,
			});

			if (totalCreated > 0 || totalFailed > 0) {
				await logLeadActivity({
					createdBy: req.user,
					action: leadActivityActions.LEAD_UPLOADED,
					summary: isGlobal
						? `${req.user.firstName} added ${totalCreated} new lead${totalCreated !== 1 ? "s" : ""} to the platform${totalFailed > 0 ? ` (${totalFailed} failed)` : ""}`
						: `${req.user.firstName} added ${totalCreated} new lead${totalCreated !== 1 ? "s" : ""} via "${campaign.campaignName}"${totalFailed > 0 ? ` (${totalFailed} failed)` : ""}`,
					leadId: null,
					metadata: {
						uploadSessionId,
						isGlobal,
						totalCreated,
						totalFailed,
					},
				});
			}
		}

		const sessionUploaded = await getSessionUploadedCount(
			isGlobal ? null : new mongoose.Types.ObjectId(campaignId),
			uploadSessionId
		);

		return res.status(200).json({
			success: true,
			saved: insertedLeads.length + reusedLeads.length,
			failed: failedDocs.length,
			batchNumber,
			totalBatches,
			sessionUploaded,
			failedLeads: failedDocs.map(f => ({
				data: f.data,
				failedReason: f.failedReason,
			})),
		});
	} catch (err) {
		console.error("uploadLeadBatch error:", err);
		res.status(500).json({
			message:
				"Unable to process your upload right now. Please try again in a moment.",
		});
	}
};

export const getSessionStats = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { uploadSessionId } = req.query;

		const isGlobal = campaignId === "global";

		if (!isGlobal && !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		if (
			!uploadSessionId ||
			!mongoose.Types.ObjectId.isValid(uploadSessionId)
		) {
			return res.status(400).json({ message: "Invalid session." });
		}

		const queryId = isGlobal
			? null
			: new mongoose.Types.ObjectId(campaignId);

		const operations = await Operation.find({
			campaignId: queryId,
			uploadSessionId,
			status: "completed",
		});

		const uploaded = operations.reduce(
			(sum, op) => sum + (op.leadIds?.length ?? 0),
			0
		);

		return res.status(200).json({ success: true, uploaded });
	} catch (err) {
		console.error("getSessionStats error:", err);
		res.status(500).json({ message: "Failed to fetch session stats." });
	}
};

export const getFailedLeads = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { uploadSessionId } = req.query;

		const isGlobal = campaignId === "global";

		if (!isGlobal && !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
			});
		}

		const queryId = isGlobal
			? null
			: new mongoose.Types.ObjectId(campaignId);

		const query = { campaignId: queryId };

		if (
			uploadSessionId &&
			mongoose.Types.ObjectId.isValid(uploadSessionId)
		) {
			const sessionObjectId = new mongoose.Types.ObjectId(
				uploadSessionId
			);
			query.uploadSessionId = sessionObjectId;

			const operations = await Operation.find(
				{
					campaignId: queryId,
					uploadSessionId: sessionObjectId,
					status: { $in: ["completed", "failed"] },
				},
				{ batchNumber: 1 }
			).sort({ createdAt: -1 });

			const latestOperationByBatch = new Map();
			for (const operation of operations) {
				if (!latestOperationByBatch.has(operation.batchNumber)) {
					latestOperationByBatch.set(
						operation.batchNumber,
						operation._id
					);
				}
			}

			query.operationId = {
				$in: Array.from(latestOperationByBatch.values()),
			};
		}

		const failedLeads = await FailedLead.find(query).sort({
			createdAt: -1,
		});

		res.status(200).json({
			success: true,
			data: failedLeads,
			total: failedLeads.length,
		});
	} catch (err) {
		console.error("getFailedLeads error:", err);
		res.status(500).json({
			message: "Failed to fetch failed leads. Please try again.",
		});
	}
};

export const getAllLeads = async (req, res) => {
	try {
		const {
			page = 1,
			pageSize = 10,
			search = "",
			assigned = "",
			campaignId = "",
			startDate = "",
			endDate = "",
		} = req.query;

		const skip = (parseInt(page) - 1) * parseInt(pageSize);
		const limit = parseInt(pageSize);

		const campaignIds = campaignId
			? campaignId
					.split(",")
					.filter(id => mongoose.Types.ObjectId.isValid(id.trim()))
					.map(id => new mongoose.Types.ObjectId(id.trim()))
			: [];

		const leadMatch = { isDeleted: { $ne: true } };

		if (search) {
			const normalizedSearch = search.trim();
			const parts = normalizedSearch.split(/\s+/);

			if (parts.length === 1) {
				const escaped = escapeRegex(parts[0]);
				leadMatch.$or = [
					{ firstName: { $regex: escaped, $options: "i" } },
					{ middleName: { $regex: escaped, $options: "i" } },
					{ lastName: { $regex: escaped, $options: "i" } },
					{ studentMobile: { $regex: escaped, $options: "i" } },
					{ parentMobile: { $regex: escaped, $options: "i" } },
					{ whatsappNumber: { $regex: escaped, $options: "i" } },
				];
			} else {
				const first = escapeRegex(parts[0]);
				const rest = escapeRegex(parts.slice(1).join(" "));
				leadMatch.$and = [
					{ firstName: { $regex: first, $options: "i" } },
					{
						$or: [
							{ middleName: { $regex: rest, $options: "i" } },
							{ lastName: { $regex: rest, $options: "i" } },
						],
					},
				];
			}
		}

		if (startDate || endDate) {
			leadMatch.createdAt = {};
			if (startDate) {
				leadMatch.createdAt.$gte = new Date(startDate);
			}
			if (endDate) {
				const end = new Date(endDate);
				end.setHours(23, 59, 59, 999);
				leadMatch.createdAt.$lte = end;
			}
		}

		const pipeline = [];

		if (Object.keys(leadMatch).length > 0) {
			pipeline.push({ $match: leadMatch });
		}

		pipeline.push({
			$lookup: {
				from: "campaignleads",
				localField: "_id",
				foreignField: "leadId",
				pipeline: [
					{ $match: { isRemoved: { $ne: true } } },
					{ $project: { campaignId: 1 } },
				],
				as: "campaignLeads",
			},
		});

		if (assigned === "unassigned") {
			pipeline.push({
				$match: { campaignLeads: { $size: 0 } },
			});
		} else if (assigned === "assigned") {
			pipeline.push({
				$match: { "campaignLeads.0": { $exists: true } },
			});
		}

		if (campaignIds.length > 0) {
			pipeline.push({
				$match: {
					"campaignLeads.campaignId": { $in: campaignIds },
				},
			});
		}

		pipeline.push({
			$addFields: {
				campaignCount: { $size: "$campaignLeads" },
			},
		});

		const countPipeline = [...pipeline, { $count: "total" }];

		pipeline.push({ $sort: { createdAt: -1, _id: -1 } });
		pipeline.push({ $skip: skip });
		pipeline.push({ $limit: limit });
		pipeline.push({
			$project: {
				_id: 1,
				firstName: 1,
				middleName: 1,
				lastName: 1,
				studentMobile: 1,
				parentMobile: 1,
				whatsappNumber: 1,
				city: 1,
				class: 1,
				stream: 1,
				schoolName: 1,
				sourceOfLead: 1,
				contactPerson: 1,
				createdAt: 1,
				campaignCount: 1,
			},
		});

		const [data, countResult] = await Promise.all([
			Lead.aggregate(pipeline),
			Lead.aggregate(countPipeline),
		]);

		const total = countResult[0]?.total ?? 0;

		return res.status(200).json({
			success: true,
			data,
			total,
			page: parseInt(page),
			pageSize: limit,
			totalPages: Math.ceil(total / limit),
		});
	} catch (err) {
		console.error("getAllLeads error:", err);
		res.status(500).json({
			message: "Failed to fetch leads. Please try again.",
		});
	}
};

export const moveLeadsToCampaign = async (req, res) => {
	try {
		const { campaignId, leadIds } = req.body;

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign ID." });
		}

		if (!Array.isArray(leadIds) || leadIds.length === 0) {
			return res.status(400).json({
				message: "No leads provided. Please select at least one lead.",
			});
		}

		const validLeadIds = leadIds
			.filter(id => mongoose.Types.ObjectId.isValid(id))
			.map(id => new mongoose.Types.ObjectId(id));

		if (validLeadIds.length === 0) {
			return res
				.status(400)
				.json({ message: "Invalid lead IDs provided." });
		}

		const campaign = await Campaign.findById(campaignId);

		if (!campaign) {
			return res.status(404).json({ message: "Campaign not found." });
		}

		if (campaign.campaignStatus === "Inactive") {
			return res.status(400).json({
				message: "Cannot move leads to an inactive campaign.",
			});
		}

		const existingLeads = await Lead.find(
			{
				_id: { $in: validLeadIds },
				isDeleted: { $ne: true },
			},
			{ _id: 1 }
		);

		if (existingLeads.length === 0) {
			return res.status(404).json({ message: "No valid leads found." });
		}

		const existingLeadIds = existingLeads.map(l => l._id);

		const existingLinks = await CampaignLead.find(
			{
				campaignId: new mongoose.Types.ObjectId(campaignId),
				leadId: { $in: existingLeadIds },
				isRemoved: { $ne: true },
			},
			{ leadId: 1 }
		);

		const alreadyInCampaignSet = new Set(
			existingLinks.map(l => l.leadId.toString())
		);

		const skippedLeadIds = existingLinks.map(l => l.leadId);

		const leadsToMove = existingLeadIds.filter(
			id => !alreadyInCampaignSet.has(id.toString())
		);

		const skippedCount = alreadyInCampaignSet.size;

		if (leadsToMove.length === 0) {
			return res.status(400).json({
				message:
					skippedCount === 1
						? "This lead is already in the selected campaign."
						: `All ${skippedCount} leads are already in the selected campaign.`,
			});
		}

		const campaignLeadDocs = leadsToMove.map(leadId => ({
			leadId,
			campaignId: new mongoose.Types.ObjectId(campaignId),
			sourceType: "moved",
		}));

		await CampaignLead.insertMany(campaignLeadDocs, { ordered: false });

		await Campaign.findByIdAndUpdate(campaignId, {
			$inc: { leadCount: leadsToMove.length },
		});

		let message = `${leadsToMove.length} lead${leadsToMove.length > 1 ? "s" : ""} moved to successfully.`;

		if (skippedCount > 0) {
			message += ` ${skippedCount} lead${skippedCount > 1 ? "s were" : " was"} already in this campaign and skipped.`;
		}

		if (leadsToMove.length > 0) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_MOVED,
				summary: `${leadsToMove.length} lead${leadsToMove.length > 1 ? "s" : ""} added to "${campaign.campaignName}"`,
				campaignId: campaign._id,
				leadIds: leadsToMove,
			});

			await logLeadActivity({
				createdBy: req.user,
				action: leadActivityActions.LEAD_MOVED,
				summary: `${leadsToMove.length} lead${leadsToMove.length > 1 ? "s" : ""} moved to campaign "${campaign.campaignName}"`,
				leadId: null,
				metadata: {
					campaignId,
					totalMoved: leadsToMove.length,
					totalSkipped: skippedCount,
					leadIds: leadsToMove,
					skippedLeadIds,
				},
			});
		}

		return res.status(200).json({
			success: true,
			moved: leadsToMove.length,
			skipped: skippedCount,
			message,
		});
	} catch (err) {
		console.error("moveLeadsToCampaign error:", err);
		res.status(500).json({
			message: "Failed to move leads. Please try again.",
		});
	}
};

export const getLeadsByCampaign = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const {
			page = 1,
			limit = 10,
			search = "",
			stream,
			class: classVal,
			stage,
			leadStatus,
			callerIds,
		} = req.query;
		// console.log(req.query);
		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const campaignObjectId = new mongoose.Types.ObjectId(campaignId);
		const numericPage = Math.max(1, Number(page));
		const numericLimit = Math.max(1, Number(limit));
		const skip = (numericPage - 1) * numericLimit;

		const campaignLeadMatch = {
			campaignId: campaignObjectId,
			isRemoved: { $ne: true },
		};

		if (req.user.role === rolesValues.Caller) {
			campaignLeadMatch.assignedCaller = new mongoose.Types.ObjectId(
				req.user._id
			);
		}

		if (stage) campaignLeadMatch.stage = Number(stage);
		if (leadStatus) campaignLeadMatch.leadStatus = Number(leadStatus);

		if (callerIds) {
			const parts = callerIds.split(",");
			const hasUnassigned = parts.includes("unassigned");
			const ids = parts
				.filter(id => mongoose.Types.ObjectId.isValid(id))
				.map(id => new mongoose.Types.ObjectId(id));

			if (hasUnassigned && ids.length > 0) {
				campaignLeadMatch.$or = [
					{ assignedCaller: null },
					{ assignedCaller: { $exists: false } },
					{ assignedCaller: { $in: ids } },
				];
			} else if (hasUnassigned) {
				campaignLeadMatch.$or = [
					{ assignedCaller: null },
					{ assignedCaller: { $exists: false } },
				];
			} else if (ids.length > 0) {
				campaignLeadMatch.assignedCaller = { $in: ids };
			}
		}

		const leadMatch = {};

		if (stream) leadMatch.stream = stream;
		if (classVal) leadMatch.class = classVal;

		if (search) {
			const normalizedSearch = String(search).trim();
			const parts = normalizedSearch.split(/\s+/);

			if (parts.length === 1) {
				const escaped = escapeRegex(parts[0]);
				leadMatch.$or = [
					{ firstName: { $regex: escaped, $options: "i" } },
					{ middleName: { $regex: escaped, $options: "i" } },
					{ lastName: { $regex: escaped, $options: "i" } },
					{ studentMobile: { $regex: escaped, $options: "i" } },
					{ parentMobile: { $regex: escaped, $options: "i" } },
					{ whatsappNumber: { $regex: escaped, $options: "i" } },
				];
			} else {
				const first = escapeRegex(parts[0]);
				const rest = escapeRegex(parts.slice(1).join(" "));
				leadMatch.$and = [
					{ firstName: { $regex: first, $options: "i" } },
					{
						$or: [
							{ middleName: { $regex: rest, $options: "i" } },
							{ lastName: { $regex: rest, $options: "i" } },
						],
					},
				];
			}
		}

		const pipeline = [];

		pipeline.push({ $match: campaignLeadMatch });

		pipeline.push({
			$lookup: {
				from: "leads",
				localField: "leadId",
				foreignField: "_id",
				as: "lead",
			},
		});

		pipeline.push({
			$unwind: { path: "$lead", preserveNullAndEmptyArrays: false },
		});

		pipeline.push({ $match: { "lead.isDeleted": { $ne: true } } });

		if (Object.keys(leadMatch).length > 0) {
			const prefixedMatch = {};
			for (const [key, val] of Object.entries(leadMatch)) {
				if (key === "$or") {
					prefixedMatch.$or = val.map(condition =>
						Object.fromEntries(
							Object.entries(condition).map(([k, v]) => [
								`lead.${k}`,
								v,
							])
						)
					);
				} else if (key === "$and") {
					prefixedMatch.$and = val.map(condition => {
						if (condition.$or) {
							return {
								$or: condition.$or.map(c =>
									Object.fromEntries(
										Object.entries(c).map(([k, v]) => [
											`lead.${k}`,
											v,
										])
									)
								),
							};
						}
						return Object.fromEntries(
							Object.entries(condition).map(([k, v]) => [
								`lead.${k}`,
								v,
							])
						);
					});
				} else {
					prefixedMatch[`lead.${key}`] = val;
				}
			}
			pipeline.push({ $match: prefixedMatch });
		}

		pipeline.push({
			$lookup: {
				from: "users",
				localField: "assignedCaller",
				foreignField: "_id",
				pipeline: [
					{
						$project: {
							_id: 1,
							firstName: 1,
							lastName: 1,
							email: 1,
						},
					},
				],
				as: "assignedCallerInfo",
			},
		});

		pipeline.push({
			$lookup: {
				from: "users",
				localField: "remarks.updatedBy",
				foreignField: "_id",
				pipeline: [
					{
						$project: {
							_id: 1,
							firstName: 1,
							lastName: 1,
						},
					},
				],
				as: "remarkUsers",
			},
		});

		const countPipeline = [...pipeline, { $count: "total" }];

		pipeline.push({ $sort: { createdAt: -1, _id: -1 } });
		pipeline.push({ $skip: skip });
		pipeline.push({ $limit: numericLimit });

		pipeline.push({
			$project: {
				_id: 1,
				campaignLeadId: "$_id",
				leadId: "$lead._id",
				campaignId: "$campaignId",
				firstName: "$lead.firstName",
				middleName: "$lead.middleName",
				lastName: "$lead.lastName",
				studentMobile: "$lead.studentMobile",
				parentMobile: "$lead.parentMobile",
				whatsappNumber: "$lead.whatsappNumber",
				city: "$lead.city",
				class: "$lead.class",
				stream: "$lead.stream",
				schoolName: "$lead.schoolName",
				sourceOfLead: "$lead.sourceOfLead",
				contactPerson: "$lead.contactPerson",
				stage: 1,
				leadStatus: 1,
				lastCallDate: 1,
				dateOfTest: 1,
				placeOfTest: 1,
				marksObtained: 1,
				interestedInEngineering: 1,
				bootCampAttended: 1,
				createdAt: 1,

				assignedCaller: {
					$cond: {
						if: { $gt: [{ $size: "$assignedCallerInfo" }, 0] },
						then: { $arrayElemAt: ["$assignedCallerInfo", 0] },
						else: null,
					},
				},
			},
		});

		const [data, countResult] = await Promise.all([
			CampaignLead.aggregate(pipeline),
			CampaignLead.aggregate(countPipeline),
		]);

		const total = countResult[0]?.total ?? 0;

		if (req.user.role === rolesValues.Caller) {
			const callerData = data.map(lead => ({
				_id: lead._id,
				leadId: lead.leadId,
				firstName: lead.firstName,
				middleName: lead.middleName,
				lastName: lead.lastName,
				stage: lead.stage,
				leadStatus: lead.leadStatus,
				studentMobile: lead.studentMobile,
				parentMobile: lead.parentMobile,
				whatsappNumber: lead.whatsappNumber,
				city: lead.city,
				class: lead.class,
				stream: lead.stream,
				schoolName: lead.schoolName,
				contactPerson: lead.contactPerson,
				marksObtained: lead.marksObtained,
				interestedInEngineering: lead.interestedInEngineering,
				bootCampAttended: lead.bootCampAttended,
				dateOfTest: lead.dateOfTest,
				placeOfTest: lead.placeOfTest,
				lastCallDate: lead.lastCallDate,
				remarks: lead.remarks,
				createdAt: lead.createdAt,
			}));

			return res.status(200).json({
				success: true,
				data: callerData,
				pagination: {
					total,
					page: numericPage,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		return res.status(200).json({
			success: true,
			data,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
			},
		});
	} catch (err) {
		console.error("getLeadsByCampaign error:", err);
		res.status(500).json({ message: "Failed to fetch leads" });
	}
};

export const getLeadById = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { campaignId } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const leadObjectId = new mongoose.Types.ObjectId(leadId);
		const isAdmin = req.user.role !== rolesValues.Caller;

		const lead = await Lead.findOne({
			_id: leadObjectId,
			isDeleted: { $ne: true },
		});

		if (!lead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		let campaignLeadData = null;

		if (campaignId && mongoose.Types.ObjectId.isValid(campaignId)) {
			const campaignLeadQuery = {
				leadId: leadObjectId,
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			};

			if (req.user.role === rolesValues.Caller) {
				campaignLeadQuery.assignedCaller = new mongoose.Types.ObjectId(
					req.user._id
				);
			}

			const campaignLead = await CampaignLead.findOne(campaignLeadQuery)
				.populate("assignedCaller", "firstName lastName email")
				.populate("remarks.updatedBy", "firstName lastName");

			if (campaignLead) {
				campaignLeadData = campaignLead;
			}
		} else if (!isAdmin) {
			return res.status(400).json({
				message: "Campaign ID is required.",
			});
		}

		const callLogsCount = campaignLeadData
			? await CallLogs.countDocuments({
					campaignLeadId: campaignLeadData._id,
				})
			: 0;

		const response = {
			_id: lead._id,
			firstName: lead.firstName,
			middleName: lead.middleName,
			lastName: lead.lastName,
			studentMobile: lead.studentMobile,
			parentMobile: lead.parentMobile,
			whatsappNumber: lead.whatsappNumber,
			city: lead.city,
			class: lead.class,
			stream: lead.stream,
			schoolName: lead.schoolName,
			contactPerson: lead.contactPerson,
			createdAt: lead.createdAt,
			callLogsCount,

			...(isAdmin && {
				sourceOfLead: lead.sourceOfLead,
			}),

			...(campaignLeadData && {
				campaignLeadId: campaignLeadData._id,
				stage: campaignLeadData.stage,
				leadStatus: campaignLeadData.leadStatus,
				sourceType: campaignLeadData.sourceType,
				lastCallDate: campaignLeadData.lastCallDate,
				dateOfTest: campaignLeadData.dateOfTest,
				placeOfTest: campaignLeadData.placeOfTest,
				marksObtained: campaignLeadData.marksObtained,
				interestedInEngineering:
					campaignLeadData.interestedInEngineering,
				bootCampAttended: campaignLeadData.bootCampAttended,
				assignedCaller: isAdmin
					? campaignLeadData.assignedCaller
					: undefined,
			}),
		};

		return res.status(200).json({
			success: true,
			data: response,
		});
	} catch (err) {
		console.error("getLeadById error:", err);
		res.status(500).json({ message: "Failed to fetch lead." });
	}
};

export const getLeadCallerHistory = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { page = 1, limit = 5, campaignId } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.max(1, Number(limit) || 5);

		const match = {
			leadId: new mongoose.Types.ObjectId(leadId),
			isRemoved: { $ne: true },
		};

		if (campaignId && mongoose.Types.ObjectId.isValid(campaignId)) {
			match.campaignId = new mongoose.Types.ObjectId(campaignId);
		}

		const campaignLead = await CampaignLead.findOne(match)
			.populate("callerHistory.callerFrom", "firstName lastName")
			.populate("callerHistory.callerTo", "firstName lastName")
			.populate("callerHistory.assignedBy", "firstName lastName");

		if (!campaignLead) {
			return res.status(200).json({
				success: true,
				data: [],
				pagination: {
					total: 0,
					page: numericPage,
					pages: 0,
					limit: numericLimit,
				},
			});
		}

		const fullHistory = [...(campaignLead.callerHistory ?? [])].reverse();
		const total = fullHistory.length;
		const startIndex = (numericPage - 1) * numericLimit;
		const paginatedHistory = fullHistory.slice(
			startIndex,
			startIndex + numericLimit
		);

		return res.status(200).json({
			success: true,
			data: paginatedHistory,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
				limit: numericLimit,
			},
		});
	} catch (err) {
		console.error("getLeadCallerHistory error:", err);
		res.status(500).json({ message: "Failed to fetch caller history." });
	}
};

export const getLeadCallLogs = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { page = 1, limit = 10, campaignId } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res
				.status(400)
				.json({ message: "Valid campaignId is required." });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.max(1, Number(limit) || 10);

		const campaignLead = await CampaignLead.findOne(
			{
				leadId: new mongoose.Types.ObjectId(leadId),
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			},
			{ _id: 1 }
		);

		if (!campaignLead) {
			return res.status(200).json({
				success: true,
				data: [],
				pagination: {
					total: 0,
					page: numericPage,
					pages: 0,
					limit: numericLimit,
				},
			});
		}

		const query = { campaignLeadId: campaignLead._id };

		const [total, callLogs] = await Promise.all([
			CallLogs.countDocuments(query),
			CallLogs.find(query)
				.populate("callerId", "firstName lastName")
				.sort({ callDate: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit),
		]);

		const callLogsForResponse = await Promise.all(
			callLogs.map(async log => {
				const plain = log.toObject();
				let callRecordingUrl = plain.callRecordingUrl ?? null;
				if (plain.callRecordingUrl) {
					callRecordingUrl =
						(await getSignedRecordingUrl(plain.callRecordingUrl)) ??
						plain.callRecordingUrl;
				}
				return {
					_id: plain._id,
					stage: plain.stage ?? undefined,
					callerId: plain.callerId ?? undefined,
					leadStatusAfterCall: plain.leadStatusAfterCall ?? undefined,
					remarks: plain.remarks ?? undefined,
					callDate: plain.callDate ?? undefined,
					callPickedBy: plain.callPickedBy ?? undefined,
					feeDiscussion: plain.feeDiscussion ?? undefined,
					scopeOfDegree: plain.scopeOfDegree ?? undefined,
					programDetails: plain.programDetails ?? undefined,
					campusLocation: plain.campusLocation ?? undefined,
					uspsExplained: plain.uspsExplained ?? undefined,
					nextAction: plain.nextAction ?? undefined,
					followUpDate: plain.followUpDate ?? undefined,
					followUpTime: plain.followUpTime ?? undefined,
					callRecordingUrl: callRecordingUrl ?? undefined,
				};
			})
		);

		return res.status(200).json({
			success: true,
			data: callLogsForResponse,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
				limit: numericLimit,
			},
		});
	} catch (err) {
		console.error("getLeadCallLogs error:", err);
		res.status(500).json({ message: "Failed to fetch call logs." });
	}
};

export const getLeadStageCounts = async (req, res) => {
	try {
		const { id: campaignId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
			});
		}

		const counts = await CampaignLead.aggregate([
			{
				$match: {
					campaignId: new mongoose.Types.ObjectId(campaignId),
					isRemoved: { $ne: true },
				},
			},
			{ $group: { _id: "$stage", count: { $sum: 1 } } },
		]);

		const countMap = {};
		for (const item of counts) {
			countMap[item._id] = item.count;
		}

		const stageCounts = [
			countMap[1] ?? 0,
			countMap[2] ?? 0,
			countMap[3] ?? 0,
		];

		res.status(200).json({ success: true, data: stageCounts });
	} catch (err) {
		console.error("getLeadStageCounts error:", err);
		res.status(500).json({
			message: "Failed to fetch stage counts. Please try again.",
		});
	}
};

export const assignCallerToLeads = async (req, res) => {
	try {
		const { leadIds, callerId, campaignId, stage } = req.body;

		if (!Array.isArray(leadIds) || leadIds.length === 0) {
			return res.status(400).json({
				message: "No leads selected. Please select at least one lead.",
			});
		}

		if (!callerId || !mongoose.Types.ObjectId.isValid(callerId)) {
			return res.status(400).json({
				message: "Invalid caller selected. Please try again.",
			});
		}

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		const validIds = leadIds
			.filter(id => mongoose.Types.ObjectId.isValid(id))
			.map(id => new mongoose.Types.ObjectId(id));

		if (validIds.length === 0) {
			return res
				.status(400)
				.json({ message: "Invalid lead IDs provided." });
		}

		const existingCampaignLeads = await CampaignLead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			},
			{ _id: 1, leadId: 1, assignedCaller: 1, stage: 1 }
		);

		if (existingCampaignLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const now = new Date();
		const callerObjectId = new mongoose.Types.ObjectId(callerId);

		const leadsToUpdate = existingCampaignLeads.filter(cl => {
			const current = cl.assignedCaller?.toString();
			return current !== callerObjectId.toString();
		});
		const updatedLeadIds = leadsToUpdate.map(cl => cl.leadId);

		if (leadsToUpdate.length === 0) {
			return res.status(200).json({
				success: false,
				assigned: 0,
				message: "Selected leads already assigned to this caller.",
			});
		}

		const bulkOps = leadsToUpdate.map(campaignLead => {
			const callerFrom = campaignLead.assignedCaller ?? null;
			const callerChanged =
				!callerFrom ||
				callerFrom.toString() !== callerObjectId.toString();

			const action =
				callerFrom && callerChanged ? "reassigned" : "assigned";

			const update = {
				$set: { assignedCaller: callerObjectId },
			};

			if (callerChanged) {
				update.$push = {
					callerHistory: {
						action,
						callerFrom,
						callerTo: callerObjectId,
						stage: stage ?? campaignLead.stage,
						assignedBy: req.user._id,
						timestamp: now,
					},
				};
			}

			return {
				updateOne: {
					filter: { _id: campaignLead._id },
					update,
				},
			};
		});

		const result = await CampaignLead.bulkWrite(bulkOps);

		if (updatedLeadIds.length > 0) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_CALLER_ASSIGNED,
				summary: `${updatedLeadIds.length} lead${updatedLeadIds.length > 1 ? "s" : ""} assigned to caller`,
				campaignId,
				leadIds: updatedLeadIds,
				metadata: { callerId },
			});
		}

		return res.status(200).json({
			success: true,
			assigned: result.modifiedCount,
			message: `Caller assigned to ${result.modifiedCount} leads successfully.`,
		});
	} catch (err) {
		console.error("assignCallerToLeads error:", err);
		res.status(500).json({
			message: "Failed to assign caller. Please try again.",
		});
	}
};

export const moveLeadsToNextStage = async (req, res) => {
	try {
		const { leadIds, currentStage, campaignId } = req.body;

		if (!Array.isArray(leadIds) || leadIds.length === 0) {
			return res.status(400).json({
				message: "No leads selected. Please select at least one lead.",
			});
		}

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		const nextStage = currentStage + 1;

		if (nextStage > 3) {
			return res.status(400).json({
				message: "Leads are already in the final stage.",
			});
		}

		const validIds = leadIds
			.filter(id => mongoose.Types.ObjectId.isValid(id))
			.map(id => new mongoose.Types.ObjectId(id));

		if (validIds.length === 0) {
			return res
				.status(400)
				.json({ message: "Invalid lead IDs provided." });
		}

		const existingCampaignLeads = await CampaignLead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				stage: currentStage,
				isRemoved: { $ne: true },
			},
			{ _id: 1, leadId: 1, assignedCaller: 1 }
		);

		if (existingCampaignLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const actualLeadIds = existingCampaignLeads.map(cl => cl.leadId);

		const now = new Date();

		const bulkOps = existingCampaignLeads.map(campaignLead => {
			const callerFrom = campaignLead.assignedCaller ?? null;

			const update = {
				$set: {
					stage: nextStage,
					assignedCaller: null,
				},
			};

			if (callerFrom) {
				update.$push = {
					callerHistory: {
						action: "stage-moved",
						callerFrom,
						callerTo: null,
						stageFrom: currentStage,
						stageTo: nextStage,
						stage: currentStage,
						assignedBy: req.user._id,
						timestamp: now,
					},
				};
			}

			return {
				updateOne: {
					filter: { _id: campaignLead._id },
					update,
				},
			};
		});

		const result = await CampaignLead.bulkWrite(bulkOps);

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_STAGE_CHANGED,
			summary: `${result.modifiedCount} Leads moved from Stage ${currentStage} to Stage ${nextStage}`,
			campaignId,
			leadIds: actualLeadIds,
			metadata: {
				changedStage: { from: currentStage, to: nextStage },
				count: result.modifiedCount,
			},
		});

		return res.status(200).json({
			success: true,
			moved: result.modifiedCount,
			message: `${result.modifiedCount} leads moved to stage ${nextStage}.`,
		});
	} catch (err) {
		console.error("moveLeadsToNextStage error:", err);
		res.status(500).json({
			message: "Failed to move leads. Please try again.",
		});
	}
};

export const moveLeadsToPreviousStage = async (req, res) => {
	try {
		const { leadIds, currentStage, campaignId } = req.body;

		if (!Array.isArray(leadIds) || leadIds.length === 0) {
			return res.status(400).json({
				message: "No leads selected. Please select at least one lead.",
			});
		}

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		if (!currentStage || ![2, 3].includes(Number(currentStage))) {
			return res.status(400).json({ message: "Invalid stage." });
		}

		const prevStage = Number(currentStage) - 1;

		const validIds = leadIds
			.filter(id => mongoose.Types.ObjectId.isValid(id))
			.map(id => new mongoose.Types.ObjectId(id));

		if (validIds.length === 0) {
			return res
				.status(400)
				.json({ message: "Invalid lead IDs provided." });
		}

		const existingCampaignLeads = await CampaignLead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				stage: Number(currentStage),
				isRemoved: { $ne: true },
			},
			{ _id: 1, leadId: 1, assignedCaller: 1 }
		);

		if (existingCampaignLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const actualLeadIds = existingCampaignLeads.map(cl => cl.leadId);

		const now = new Date();

		const bulkOps = existingCampaignLeads.map(campaignLead => {
			const callerFrom = campaignLead.assignedCaller ?? null;

			const update = {
				$set: {
					stage: prevStage,
					assignedCaller: null,
				},
			};

			if (callerFrom) {
				update.$push = {
					callerHistory: {
						action: "stage-moved",
						callerFrom,
						callerTo: null,
						stageFrom: Number(currentStage),
						stageTo: prevStage,
						stage: Number(currentStage),
						assignedBy: req.user._id,
						timestamp: now,
					},
				};
			}

			return {
				updateOne: {
					filter: { _id: campaignLead._id },
					update,
				},
			};
		});

		const result = await CampaignLead.bulkWrite(bulkOps);

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_STAGE_CHANGED,
			summary: `${result.modifiedCount} Leads moved back from Stage ${currentStage} to Stage ${prevStage}`,
			campaignId,
			leadIds: actualLeadIds,
			metadata: {
				changedStage: { from: Number(currentStage), to: prevStage },
				count: result.modifiedCount,
			},
		});

		return res.status(200).json({
			success: true,
			moved: result.modifiedCount,
			message: `${result.modifiedCount} leads moved back to stage ${prevStage}.`,
		});
	} catch (err) {
		console.error("moveLeadsToPreviousStage error:", err);
		res.status(500).json({
			message: "Failed to move leads. Please try again.",
		});
	}
};

export const updateLead = async (req, res) => {
	try {
		const { id: leadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const {
			firstName,
			middleName,
			lastName,
			studentMobile,
			parentMobile,
			whatsappNumber,
			city,
			class: classVal,
			stream,
			schoolName,
			sourceOfLead,
			callerId,
			contactPerson,
			marksObtained,
			dateOfTest,
			placeOfTest,
			interestedInEngineering,
			bootCampAttended,
			campaignId,
		} = req.body;

		if (!firstName?.trim())
			return res.status(400).json({ message: "First name is required." });
		if (firstName.length > 50)
			return res
				.status(400)
				.json({ message: "First name cannot exceed 50 characters." });
		if (middleName && middleName.length > 50)
			return res
				.status(400)
				.json({ message: "Middle name cannot exceed 50 characters." });
		if (lastName && lastName.length > 50)
			return res
				.status(400)
				.json({ message: "Last name cannot exceed 50 characters." });
		if (!city?.trim())
			return res.status(400).json({ message: "City is required." });
		if (!classVal)
			return res.status(400).json({ message: "Class is required." });
		if (!stream)
			return res.status(400).json({ message: "Stream is required." });
		if (!schoolName?.trim())
			return res
				.status(400)
				.json({ message: "School name is required." });
		if (!contactPerson?.trim())
			return res
				.status(400)
				.json({ message: "Contact person is required." });
		if (
			!studentMobile?.trim() &&
			!parentMobile?.trim() &&
			!whatsappNumber?.trim()
		)
			return res
				.status(400)
				.json({ message: "At least one mobile number is required." });

		const oldLead = await Lead.findOne({
			_id: leadId,
			isDeleted: { $ne: true },
		});
		if (!oldLead)
			return res.status(404).json({ message: "Lead not found." });

		let oldCampaignLead = null;
		if (campaignId && mongoose.Types.ObjectId.isValid(campaignId)) {
			oldCampaignLead = await CampaignLead.findOne({
				leadId: new mongoose.Types.ObjectId(leadId),
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			});
		}

		const updatedLead = await Lead.findByIdAndUpdate(
			leadId,
			{
				$set: {
					firstName: firstName?.trim().toLowerCase(),
					middleName: middleName?.trim().toLowerCase(),
					lastName: lastName?.trim().toLowerCase(),
					studentMobile,
					parentMobile,
					whatsappNumber,
					city,
					class: classVal,
					stream,
					schoolName,
					contactPerson,
					sourceOfLead:
						req.user.role === rolesValues.Admin
							? sourceOfLead
							: oldLead.sourceOfLead,
				},
			},
			{ new: true }
		);

		if (oldCampaignLead) {
			const oldCallerId =
				oldCampaignLead.assignedCaller?.toString() ?? null;
			const newCallerId =
				req.user.role === rolesValues.Caller
					? oldCallerId
					: callerId !== undefined
						? callerId && mongoose.Types.ObjectId.isValid(callerId)
							? callerId.toString()
							: null
						: oldCallerId;

			const callerChanged = oldCallerId !== newCallerId;

			const campaignLeadUpdate = {
				$set: {
					marksObtained,
					dateOfTest: dateOfTest || null,
					placeOfTest,
					interestedInEngineering,
					bootCampAttended,
					assignedCaller: newCallerId
						? new mongoose.Types.ObjectId(newCallerId)
						: null,
				},
			};

			if (callerChanged) {
				let action;
				if (!oldCallerId && newCallerId) action = "assigned";
				else if (oldCallerId && newCallerId) action = "reassigned";
				else if (oldCallerId && !newCallerId) action = "removed";

				campaignLeadUpdate.$push = {
					callerHistory: {
						action,
						callerFrom: oldCallerId
							? new mongoose.Types.ObjectId(oldCallerId)
							: null,
						callerTo: newCallerId
							? new mongoose.Types.ObjectId(newCallerId)
							: null,
						stageFrom: oldCampaignLead.stage,
						stageTo: oldCampaignLead.stage,
						assignedBy: req.user._id,
						timestamp: new Date(),
					},
				};
			}

			await CampaignLead.findByIdAndUpdate(
				oldCampaignLead._id,
				campaignLeadUpdate
			);
		}

		const changedFields = detectLeadChanges(
			{ ...oldLead.toObject(), ...(oldCampaignLead?.toObject() ?? {}) },
			req.body,
			false,
			null,
			null
		);

		const leadFields = [
			"firstName",
			"middleName",
			"lastName",
			"studentMobile",
			"parentMobile",
			"whatsappNumber",
			"city",
			"class",
			"stream",
			"schoolName",
			"contactPerson",
			"sourceOfLead",
		];

		const campaignFields = [
			"marksObtained",
			"dateOfTest",
			"placeOfTest",
			"interestedInEngineering",
			"bootCampAttended",
			"assignedCaller",
		];

		const leadChanges = Object.fromEntries(
			Object.entries(changedFields).filter(([key]) =>
				leadFields.includes(key)
			)
		);

		const campaignChanges = Object.fromEntries(
			Object.entries(changedFields).filter(([key]) =>
				campaignFields.includes(key)
			)
		);

		if (Object.keys(leadChanges).length > 0) {
			await logLeadActivity({
				createdBy: req.user,
				action: leadActivityActions.LEAD_UPDATED,
				summary:
					`Lead ${updatedLead.firstName} ${updatedLead.lastName ?? ""} updated`.trim(),
				leadId: updatedLead._id,
				metadata: { changedFields: leadChanges },
			});
		}

		if (Object.keys(campaignChanges).length > 0 && campaignId) {
			await logCampaignActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_UPDATED,
				summary:
					`Lead ${updatedLead.firstName} ${updatedLead.lastName ?? ""} updated`.trim(),
				campaignId,
				leadIds: [updatedLead._id],
				metadata: { changedFields: campaignChanges },
			});
		}

		return res.status(200).json({
			success: true,
			message: "Lead updated successfully.",
		});
	} catch (err) {
		console.error("updateLead error:", err);
		res.status(500).json({
			message: "Failed to update lead. Please try again.",
		});
	}
};

export const addCall = async (req, res) => {
	try {
		const { id: leadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(leadId))
			return res.status(400).json({ message: "Invalid lead ID." });

		const {
			campaignId,
			leadStatus,
			remarks,
			callPickedBy,
			feeDiscussion,
			scopeOfDegree,
			programDetails,
			campusLocation,
			uspsExplained,
			nextAction,
			callRecordingUrl,
			followUpDate,
			followUpTime,
		} = req.body;

		if (!remarks?.trim())
			return res.status(400).json({ message: "Remark is required." });

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId))
			return res
				.status(400)
				.json({ message: "Campaign ID is required." });

		if (Number(leadStatus) === 50) {
			if (!followUpDate || !followUpTime) {
				return res.status(400).json({
					message:
						"Follow-up date and time are required for Follow-up Scheduled status.",
				});
			}
			if (isNaN(new Date(followUpDate).getTime())) {
				return res
					.status(400)
					.json({ message: "Invalid follow-up date or time." });
			}
		}

		const lead = await Lead.findOne({
			_id: leadId,
			isDeleted: { $ne: true },
		});
		if (!lead) return res.status(404).json({ message: "Lead not found." });

		const campaignLead = await CampaignLead.findOne({
			leadId: new mongoose.Types.ObjectId(leadId),
			campaignId: new mongoose.Types.ObjectId(campaignId),
			isRemoved: { $ne: true },
		});

		if (!campaignLead)
			return res
				.status(404)
				.json({ message: "Lead not found in this campaign." });

		if (callRecordingUrl) {
			const allowedExtensions = [
				".mp3",
				".wav",
				".m4a",
				".aac",
				".ogg",
				".webm",
				".opus",
				".3gp",
				".amr",
				".flac",
				".wma",
			];
			const ext = path.extname(callRecordingUrl).toLowerCase();
			if (!allowedExtensions.includes(ext)) {
				return res
					.status(400)
					.json({ message: "Only audio files are allowed." });
			}
		}

		const campaignLeadUpdate = {
			$push: {
				remarks: {
					message: remarks.trim(),
					stage: campaignLead.stage,
					updatedBy: req.user._id,
					timestamp: new Date(),
				},
			},
		};

		if (leadStatus !== undefined) {
			campaignLeadUpdate.$set = {
				leadStatus: Number(leadStatus),
				lastCallDate: new Date(),
			};
		}

		await CampaignLead.findByIdAndUpdate(
			campaignLead._id,
			campaignLeadUpdate
		);

		const callLog = await CallLogs.create({
			campaignLeadId: campaignLead._id,
			callerId: req.user._id,
			leadStatusAfterCall: Number(leadStatus ?? campaignLead.leadStatus),
			stage: campaignLead.stage,
			remarks: remarks.trim(),
			callRecordingUrl: callRecordingUrl ?? null,
			callDate: new Date(),
			callPickedBy: callPickedBy || null,
			feeDiscussion: feeDiscussion || null,
			scopeOfDegree: scopeOfDegree || null,
			programDetails: programDetails || null,
			campusLocation: campusLocation || null,
			uspsExplained: uspsExplained || null,
			nextAction: nextAction || null,
			followUpDate: followUpDate ? new Date(followUpDate) : null,
			followUpTime: followUpTime || null,
		});

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.CALL_LOG_ADDED,
			summary:
				`Call logged for ${lead.firstName} ${lead.lastName ?? ""}`.trim(),
			campaignId,
			leadIds: [lead._id],
			metadata: {
				callLogId: callLog._id,
				leadStatusBefore: campaignLead.leadStatus,
				leadStatusAfter: Number(leadStatus ?? campaignLead.leadStatus),
				hasRecording: !!callRecordingUrl,
				followUpDate: followUpDate ? new Date(followUpDate) : null,
				followUpTime: followUpTime || null,
			},
		});

		return res.status(200).json({
			success: true,
			message: "Call log saved successfully.",
		});
	} catch (err) {
		console.error("addCall error:", err);
		res.status(500).json({
			message: "Failed to save call log. Please try again.",
		});
	}
};

export const deleteLead = async (req, res) => {
	try {
		const { id: campaignLeadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(campaignLeadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const campaignLead = await CampaignLead.findOneAndUpdate(
			{ _id: campaignLeadId, isRemoved: { $ne: true } },
			{ $set: { isRemoved: true } },
			{ new: true }
		);

		if (!campaignLead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		await Campaign.findByIdAndUpdate(campaignLead.campaignId, {
			$inc: { leadCount: -1 },
		});

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_DELETED,
			summary: `Lead removed from campaign`,
			campaignId: campaignLead.campaignId,
			leadIds: [campaignLead.leadId],
		});

		return res.status(200).json({
			success: true,
			message: "Lead deleted successfully.",
		});
	} catch (err) {
		console.error("deleteLead error:", err);
		res.status(500).json({
			message: "Failed to delete lead. Please try again.",
		});
	}
};

export const deleteLeads = async (req, res) => {
	try {
		const { leadIds, campaignId } = req.body;

		if (!Array.isArray(leadIds) || leadIds.length === 0) {
			return res.status(400).json({
				message: "No leads selected. Please select at least one lead.",
			});
		}

		if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		const validIds = leadIds.filter(id =>
			mongoose.Types.ObjectId.isValid(id)
		);

		if (validIds.length === 0) {
			return res
				.status(400)
				.json({ message: "Invalid lead IDs provided." });
		}
		const campaignLeads = await CampaignLead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			},
			{ leadId: 1 }
		);

		const actualLeadIds = campaignLeads.map(cl => cl.leadId);
		const result = await CampaignLead.updateMany(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isRemoved: { $ne: true },
			},
			{ $set: { isRemoved: true } }
		);

		await Campaign.findByIdAndUpdate(campaignId, {
			$inc: { leadCount: -result.modifiedCount },
		});

		await logCampaignActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_BULK_DELETED,
			summary: `${result.modifiedCount} Leads deleted`,
			campaignId,
			leadIds: actualLeadIds,
		});

		return res.status(200).json({
			success: true,
			deleted: result.modifiedCount,
			message: `${result.modifiedCount} leads deleted successfully.`,
		});
	} catch (err) {
		console.error("deleteLeads error:", err);
		res.status(500).json({
			message: "Failed to delete leads. Please try again.",
		});
	}
};

export const getRecordingUploadUrl = async (req, res) => {
	try {
		const rawLeadId = req.query.leadId;
		const leadId = Array.isArray(rawLeadId) ? rawLeadId[0] : rawLeadId;
		const { filename } = req.query;

		if (!leadId || !mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		if (!filename) {
			return res.status(400).json({ message: "Filename is required." });
		}

		const key = `oams-testing/recordings/${leadId}/${Date.now()}-${crypto.randomUUID()}-${filename}`;

		const presignedUrl = await createPresignedPost(spacesClient, {
			Bucket: APP_CONFIG.S3_SPACES_BUCKET,
			Key: key,
			Expires: 300,
		});

		const fileUrl = `https://${APP_CONFIG.S3_SPACES_BUCKET}.${APP_CONFIG.S3_SPACES_REGION}.digitaloceanspaces.com/${key}`;

		return res.status(200).json({ presignedUrl, fileUrl });
	} catch (err) {
		console.error("getRecordingUploadUrl error:", err);
		res.status(500).json({ message: "Failed to generate upload URL." });
	}
};

export const getLeadCampaigns = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { page = 1, limit = 5, search = "" } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const numericPage = Math.max(1, Number(page));
		const numericLimit = Math.max(1, Number(limit));
		const skip = (numericPage - 1) * numericLimit;

		const pipeline = [
			{
				$match: {
					leadId: new mongoose.Types.ObjectId(leadId),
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
				$lookup: {
					from: "users",
					localField: "assignedCaller",
					foreignField: "_id",
					pipeline: [
						{
							$project: {
								_id: 1,
								firstName: 1,
								lastName: 1,
								email: 1,
							},
						},
					],
					as: "caller",
				},
			},

			{
				$addFields: {
					assignedCaller: {
						$cond: {
							if: { $gt: [{ $size: "$caller" }, 0] },
							then: { $arrayElemAt: ["$caller", 0] },
							else: null,
						},
					},
				},
			},
		];

		if (search && search.trim()) {
			const escaped = search
				.trim()
				.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

			pipeline.push({
				$match: {
					"campaign.campaignName": {
						$regex: escaped,
						$options: "i",
					},
				},
			});
		}

		const countPipeline = [...pipeline, { $count: "total" }];

		pipeline.push({ $sort: { "campaign.createdAt": -1 } });
		pipeline.push({ $skip: skip });
		pipeline.push({ $limit: numericLimit });

		pipeline.push({
			$project: {
				_id: 0,

				campaignId: "$campaign._id",
				campaignName: "$campaign.campaignName",
				campaignStatus: "$campaign.campaignStatus",

				leadStage: "$stage",
				leadStatus: "$leadStatus",

				addedAt: "$createdAt",
				sourceType: "$sourceType",

				assignedCaller: {
					$cond: {
						if: { $ifNull: ["$assignedCaller", false] },
						then: {
							id: "$assignedCaller._id",
							firstName: "$assignedCaller.firstName",
							lastName: "$assignedCaller.lastName",
							email: "$assignedCaller.email",
						},
						else: null,
					},
				},
			},
		});

		const [data, countResult] = await Promise.all([
			CampaignLead.aggregate(pipeline),
			CampaignLead.aggregate(countPipeline),
		]);

		const total = countResult[0]?.total ?? 0;

		return res.status(200).json({
			success: true,
			data,
			pagination: {
				total,
				page: numericPage,
				pages: Math.ceil(total / numericLimit),
				limit: numericLimit,
			},
		});
	} catch (err) {
		console.error("getLeadCampaigns error:", err);
		return res.status(500).json({
			message: "Failed to fetch lead campaigns.",
		});
	}
};

export const deleteLeadAction = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { action, campaignIds } = req.body;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		if (!["remove-from-campaigns", "delete-globally"].includes(action)) {
			return res.status(400).json({
				message:
					'Invalid action. Must be "remove-from-campaigns" or "delete-globally".',
			});
		}

		const leadObjectId = new mongoose.Types.ObjectId(leadId);

		if (action === "remove-from-campaigns") {
			if (!Array.isArray(campaignIds) || campaignIds.length === 0) {
				return res.status(400).json({
					message:
						"campaignIds is required for remove-from-campaigns.",
				});
			}

			const validCampaignObjectIds = campaignIds
				.filter(id => mongoose.Types.ObjectId.isValid(id))
				.map(id => new mongoose.Types.ObjectId(id));

			if (validCampaignObjectIds.length === 0) {
				return res
					.status(400)
					.json({ message: "No valid campaign IDs provided." });
			}

			const activeLinks = await CampaignLead.find(
				{
					leadId: leadObjectId,
					campaignId: { $in: validCampaignObjectIds },
					isRemoved: { $ne: true },
				},
				{ _id: 1, campaignId: 1 }
			);

			if (activeLinks.length === 0) {
				return res.status(404).json({
					message:
						"Lead is not in any of the selected campaigns or already removed.",
				});
			}

			const activeLinkIds = activeLinks.map(l => l._id);

			await CampaignLead.updateMany(
				{ _id: { $in: activeLinkIds } },
				{ $set: { isRemoved: true } }
			);

			const affectedCampaignIds = activeLinks.map(l => l.campaignId);

			const campaignCountMap = {};
			for (const cId of affectedCampaignIds) {
				const key = cId.toString();
				campaignCountMap[key] = (campaignCountMap[key] ?? 0) + 1;
			}

			const bulkCampaignOps = Object.entries(campaignCountMap).map(
				([cId, count]) => ({
					updateOne: {
						filter: { _id: new mongoose.Types.ObjectId(cId) },
						update: { $inc: { leadCount: -count } },
					},
				})
			);

			if (bulkCampaignOps.length > 0) {
				await Campaign.bulkWrite(bulkCampaignOps);
			}

			const activityLogs = affectedCampaignIds.map(campaignId => ({
				createdBy: req.user._id,
				action: activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN,
				summary: "Lead removed from campaign",
				campaignId,
				leadIds: [leadObjectId],
			}));

			await CampaignActivity.insertMany(activityLogs);

			return res.status(200).json({
				success: true,
				removed: activeLinks.length,
				message: `Lead removed from ${activeLinks.length} campaign(s) successfully.`,
			});
		}

		if (action === "delete-globally") {
			const lead = await Lead.findOneAndUpdate(
				{ _id: leadObjectId, isDeleted: { $ne: true } },
				{ $set: { isDeleted: true } },
				{ new: true }
			);

			if (!lead) {
				return res
					.status(404)
					.json({ message: "Lead not found or already deleted." });
			}

			const activeLinks = await CampaignLead.find(
				{
					leadId: leadObjectId,
					isRemoved: { $ne: true },
				},
				{ _id: 1, campaignId: 1 }
			);

			if (activeLinks.length > 0) {
				const activeLinkIds = activeLinks.map(l => l._id);

				await CampaignLead.updateMany(
					{ _id: { $in: activeLinkIds } },
					{ $set: { isRemoved: true } }
				);

				const campaignCountMap = {};
				for (const link of activeLinks) {
					const key = link.campaignId.toString();
					campaignCountMap[key] = (campaignCountMap[key] ?? 0) + 1;
				}

				const bulkCampaignOps = Object.entries(campaignCountMap).map(
					([cId, count]) => ({
						updateOne: {
							filter: { _id: new mongoose.Types.ObjectId(cId) },
							update: { $inc: { leadCount: -count } },
						},
					})
				);

				await Campaign.bulkWrite(bulkCampaignOps);
			}

			if (activeLinks.length > 0) {
				const activityLogs = activeLinks.map(link => ({
					createdBy: req.user._id,
					action: activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN,
					summary: "Lead removed from campaign",
					campaignId: link.campaignId,
					leadIds: [leadObjectId],
				}));

				await CampaignActivity.insertMany(activityLogs);
			}

			await logLeadActivity({
				createdBy: req.user,
				action: leadActivityActions.LEAD_GLOBALLY_DELETED,
				summary: `Lead permanently deleted from platform`,
				leadId: leadObjectId,
				metadata: {
					totalCampaignsRemoved: activeLinks.length,
					removedCampaignIds: activeLinks.map(l => l.campaignId),
				},
			});

			return res.status(200).json({
				success: true,
				message: "Lead permanently deleted from the platform.",
			});
		}
	} catch (err) {
		console.error("deleteLeadAction error:", err);
		res.status(500).json({
			message: "Failed to delete lead. Please try again.",
		});
	}
};
