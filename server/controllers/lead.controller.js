import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";
import { leadValidationSchema } from "../validations/lead.validation.js";
import { activityLogActions, rolesValues } from "../constants/index.js";
import { logActivity } from "../utils/activityLog.js";
import { getSignedRecordingUrl } from "../utils/getSignedRecordingUrl.js";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { spacesClient } from "../config/spaces.js";
import { APP_CONFIG } from "../config/env.js";
import { CallLogs } from "../models/CallLogs.js";
import path from "path";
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

export const uploadLeadBatch = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { leads, batchNumber, totalBatches, uploadSessionId } = req.body;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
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

		const campaign = await Campaign.findById(campaignId);
		if (!campaign) {
			return res.status(404).json({
				message: "Campaign not found. Please go back and try again.",
			});
		}

		if (campaign.campaignStatus === "Inactive") {
			return res.status(400).json({
				message:
					"Campaign is inactive. Please activate it before uploading leads.",
			});
		}

		if (!Array.isArray(leads) || leads.length === 0) {
			return res.status(400).json({
				message:
					"No leads found in this batch. Please check your file and try again.",
			});
		}

		const existingOperation = await Operation.findOne({
			campaignId,
			batchNumber,
			uploadSessionId,
			status: { $in: ["completed", "failed"] },
		});

		if (existingOperation) {
			console.log(`Batch ${batchNumber} already processed, skipping`);
			const sessionUploaded = await getSessionUploadedCount(
				campaignId,
				uploadSessionId
			);
			const existingFailedLeads = await FailedLead.find(
				{
					operationId: existingOperation._id,
				},
				{
					data: 1,
					failedReason: 1,
				}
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
			campaignId,
			uploadedBy: req.user._id,
			uploadSessionId,
			batchNumber,
			totalBatches,
			totalLeads: leads.length,
			status: "pending",
		});

		const { valid: zodValid, failed: zodFailed } = validateLeads(leads);

		const firstNames = zodValid.map(lead =>
			lead.firstName.trim().toLowerCase()
		);

		const mobileNumbers = zodValid.flatMap(lead =>
			[lead.studentMobile, lead.parentMobile, lead.whatsappNumber].filter(
				Boolean
			)
		);

		const existingLeads =
			mobileNumbers.length > 0
				? await Lead.find(
						{
							campaignId: new mongoose.Types.ObjectId(campaignId),
							isDeleted: { $ne: true },
							firstName: {
								$in: firstNames.map(
									n => new RegExp(`^${n}$`, "i")
								),
							},
							$or: [
								{ studentMobile: { $in: mobileNumbers } },
								{ parentMobile: { $in: mobileNumbers } },
								{ whatsappNumber: { $in: mobileNumbers } },
							],
						},
						{
							firstName: 1,
							studentMobile: 1,
							parentMobile: 1,
							whatsappNumber: 1,
						}
					)
				: [];

		const duplicates = [];
		const cleanLeads = [];

		for (const lead of zodValid) {
			const leadName = lead.firstName.trim().toLowerCase();

			const leadMobiles = [
				lead.studentMobile,
				lead.parentMobile,
				lead.whatsappNumber,
			].filter(Boolean);

			const isDuplicate = existingLeads.some(existing => {
				const nameMatch =
					existing.firstName.trim().toLowerCase() === leadName;
				if (!nameMatch) return false;

				const existingMobiles = [
					existing.studentMobile,
					existing.parentMobile,
					existing.whatsappNumber,
				].filter(Boolean);

				return leadMobiles.some(m => existingMobiles.includes(m));
			});

			if (isDuplicate) {
				duplicates.push(lead);
			} else {
				cleanLeads.push(lead);
			}
		}

		let insertedLeads = [];
		let writeErrors = [];

		if (cleanLeads.length > 0) {
			const mappedLeads = cleanLeads.map(lead => ({
				...lead,
				campaignId: new mongoose.Types.ObjectId(campaignId),
			}));

			try {
				insertedLeads = await Lead.insertMany(mappedLeads, {
					ordered: false,
				});
			} catch (err) {
				if (err.name === "MongoBulkWriteError") {
					insertedLeads = err.insertedDocs ?? [];
					writeErrors = err.writeErrors ?? [];
				} else {
					throw err;
				}
			}
		}

		const failedDocs = [
			...zodFailed.map(({ data, failedReason }) => ({
				campaignId: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data,
				failedReason,
			})),
			...duplicates.map(lead => ({
				campaignId: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data: lead,
				failedReason:
					"Duplicate lead - already exists in this campaign",
			})),
			...writeErrors.map(e => ({
				campaignId: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				uploadSessionId: new mongoose.Types.ObjectId(uploadSessionId),
				data: cleanLeads[e.index],
				failedReason: e.errmsg || e.message || "Database write error",
			})),
		];

		if (failedDocs.length > 0) {
			try {
				await FailedLead.insertMany(failedDocs, { ordered: false });
			} catch (failErr) {
				console.error("Failed to save failed leads:", failErr.message);
			}
		}

		if (insertedLeads.length === 0) {
			await Operation.findByIdAndUpdate(operation._id, {
				status: "failed",
				failedReason: "All leads failed — zod or db validation",
			});
			const sessionUploaded = await getSessionUploadedCount(
				campaignId,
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

		await Operation.findByIdAndUpdate(operation._id, {
			status: "completed",
			leadIds: insertedLeads.map(l => l._id),
		});

		try {
			await Campaign.findByIdAndUpdate(campaignId, {
				$inc: { leadCount: insertedLeads.length },
			});
		} catch (err) {
			console.error("Failed to update leadCount:", err.message);
		}

		console.log(
			`Batch ${batchNumber}/${totalBatches} done — ${insertedLeads.length} saved, ${duplicates.length} duplicates, ${failedDocs.length} failed`
		);

		if (batchNumber === totalBatches) {
			const ops = await Operation.find({
				campaignId,
				uploadSessionId,
				status: "completed",
			});

			const totalSaved = ops.reduce(
				(sum, op) => sum + (op.leadIds?.length ?? 0),
				0
			);

			const totalFailed = await FailedLead.countDocuments({
				campaignId,
				uploadSessionId,
			});

			await logActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_BATCH_UPLOADED,
				summary: `${req.user.firstName} uploaded ${totalSaved} leads`,
				campaignId,
				metadata: {
					totalSaved,
					totalFailed,
					uploadSessionId,
				},
			});
		}
		const sessionUploaded = await getSessionUploadedCount(
			campaignId,
			uploadSessionId
		);
		return res.status(200).json({
			success: true,
			saved: insertedLeads.length,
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

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign." });
		}

		if (
			!uploadSessionId ||
			!mongoose.Types.ObjectId.isValid(uploadSessionId)
		) {
			return res.status(400).json({ message: "Invalid session." });
		}

		const operations = await Operation.find({
			campaignId,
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

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
			});
		}

		const query = { campaignId };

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
					campaignId,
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

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const query = {
			campaignId: new mongoose.Types.ObjectId(campaignId),
			isDeleted: { $ne: true },
		};
		if (req.user.role === rolesValues.Caller) {
			query.assignedCaller = new mongoose.Types.ObjectId(req.user._id);
		}

		if (stage) query.stage = Number(stage);
		if (stream) query.stream = stream;
		if (classVal) query.class = classVal;
		if (leadStatus) query.leadStatus = Number(leadStatus);
		if (callerIds) {
			const parts = callerIds.split(",");
			const hasUnassigned = parts.includes("unassigned");
			const ids = parts
				.filter(id => mongoose.Types.ObjectId.isValid(id))
				.map(id => new mongoose.Types.ObjectId(id));

			if (hasUnassigned && ids.length > 0) {
				query.$or = [
					{ assignedCaller: null },
					{ assignedCaller: { $exists: false } },
					{ assignedCaller: { $in: ids } },
				];
			} else if (hasUnassigned) {
				query.$or = [
					{ assignedCaller: null },
					{ assignedCaller: { $exists: false } },
				];
			} else if (ids.length > 0) {
				query.assignedCaller = { $in: ids };
			}
		}

		const normalizedSearch = String(search).trim();

		if (normalizedSearch) {
			const parts = normalizedSearch.split(/\s+/);

			if (parts.length === 1) {
				const escaped = escapeRegex(parts[0]);
				query.$or = [
					{ firstName: { $regex: escaped, $options: "i" } },
					{ middleName: { $regex: escaped, $options: "i" } },
					{ lastName: { $regex: escaped, $options: "i" } },
					{ studentMobile: { $regex: escaped, $options: "i" } },
					{ whatsappNumber: { $regex: escaped, $options: "i" } },
					{ parentMobile: { $regex: escaped, $options: "i" } },
				];
			} else {
				const first = escapeRegex(parts[0]);
				const rest = escapeRegex(parts.slice(1).join(" "));
				query.$and = [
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

		const numericPage = Number(page);
		const numericLimit = Number(limit);

		const [leads, total] = await Promise.all([
			Lead.find(query)
				.populate("assignedCaller", "firstName lastName email")
				.populate("remarks.updatedBy", "firstName lastName")
				.sort({ createdAt: -1, _id: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit),
			Lead.countDocuments(query),
		]);

		if (req.user.role === rolesValues.Caller) {
			const callerLeads = leads.map(lead => ({
				_id: lead._id,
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
				dateOfTest: lead.dateOfTest,
				placeOfTest: lead.placeOfTest,
				interestedInEngineering: lead.interestedInEngineering,
				bootCampAttended: lead.bootCampAttended,
				lastCallDate: lead.lastCallDate,
				remarks: lead.remarks,
				createdAt: lead.createdAt,
			}));

			return res.status(200).json({
				success: true,
				data: callerLeads,
				pagination: {
					total,
					page: numericPage,
					pages: Math.ceil(total / numericLimit),
				},
			});
		}

		res.status(200).json({
			success: true,
			data: leads,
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

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const leadObjectId = new mongoose.Types.ObjectId(leadId);

		const leadQuery = {
			_id: leadId,
			isDeleted: { $ne: true },
		};

		if (req.user.role === rolesValues.Caller) {
			leadQuery.assignedCaller = new mongoose.Types.ObjectId(
				req.user._id
			);
		}

		const [lead, callLogsCount] = await Promise.all([
			Lead.findOne(leadQuery)
				.populate("assignedCaller", "firstName lastName")
				.populate("remarks.updatedBy", "firstName lastName"),

			CallLogs.countDocuments({ leadId: leadObjectId }),
		]);

		if (!lead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		const isAdmin = req.user.role !== rolesValues.Caller;

		return res.status(200).json({
			success: true,
			data: {
				_id: lead._id,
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
				dateOfTest: lead.dateOfTest,
				placeOfTest: lead.placeOfTest,
				interestedInEngineering: lead.interestedInEngineering,
				bootCampAttended: lead.bootCampAttended,
				lastCallDate: lead.lastCallDate,
				// remarks: lead.remarks,
				createdAt: lead.createdAt,
				callLogsCount,
				...(isAdmin && {
					sourceOfLead: lead.sourceOfLead,
					assignedCaller: lead.assignedCaller,
				}),
			},
		});
	} catch (err) {
		console.error("getLeadById error:", err);
		res.status(500).json({ message: "Failed to fetch lead." });
	}
};

export const getLeadCallerHistory = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { page = 1, limit = 5 } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.max(1, Number(limit) || 5);

		const [leadMeta, leadWithHistory] = await Promise.all([
			Lead.aggregate([
				{
					$match: {
						_id: new mongoose.Types.ObjectId(leadId),
						isDeleted: { $ne: true },
					},
				},
				{
					$project: {
						_id: 1,
						total: {
							$size: { $ifNull: ["$callerHistory", []] },
						},
					},
				},
			]),
			Lead.findOne({ _id: leadId, isDeleted: { $ne: true } })
				.populate("callerHistory.callerFrom", "firstName lastName")
				.populate("callerHistory.callerTo", "firstName lastName")
				.populate("callerHistory.assignedBy", "firstName lastName"),
		]);

		if (!leadMeta.length || !leadWithHistory) {
			return res.status(404).json({ message: "Lead not found." });
		}

		const total = leadMeta[0].total ?? 0;
		const fullHistory = leadWithHistory.callerHistory ?? [];
		const latestFirstHistory = [...fullHistory].reverse();
		const startIndex = (numericPage - 1) * numericLimit;
		const paginatedHistory = latestFirstHistory.slice(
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
		res.status(500).json({
			message: "Failed to fetch caller history.",
		});
	}
};

const mapCallLogForResponse = async ({ log, currentUserId, isAdmin }) => {
	const plainLog = log.toObject();
	const currentUserIdStr = currentUserId?.toString();
	const logCallerId =
		plainLog.callerId && typeof plainLog.callerId === "object"
			? plainLog.callerId._id?.toString()
			: plainLog.callerId?.toString();
	const isOwnLog = !!currentUserIdStr && logCallerId === currentUserIdStr;

	const baseLog = {
		_id: plainLog._id,
		stage: plainLog.stage ?? null,
		leadStatusAfterCall: plainLog.leadStatusAfterCall,
		remarks: plainLog.remarks,
		callDate: plainLog.callDate,
		callPickedBy: plainLog.callPickedBy,
		feeDiscussion: plainLog.feeDiscussion,
		scopeOfDegree: plainLog.scopeOfDegree,
		programDetails: plainLog.programDetails,
		campusLocation: plainLog.campusLocation,
		uspsExplained: plainLog.uspsExplained,
		nextAction: plainLog.nextAction,
		isOwnLog,
		isLimitedView: !isAdmin && !isOwnLog,
	};

	if (!isAdmin && !isOwnLog) {
		return baseLog;
	}

	let signedRecordingUrl = plainLog.callRecordingUrl ?? null;

	if (plainLog.callRecordingUrl) {
		signedRecordingUrl =
			(await getSignedRecordingUrl(plainLog.callRecordingUrl)) ??
			plainLog.callRecordingUrl;
	}

	return {
		...baseLog,
		callerId: plainLog.callerId ?? null,
		callRecordingUrl: signedRecordingUrl,
	};
};

export const getLeadCallLogs = async (req, res) => {
	try {
		const { id: leadId } = req.params;
		const { page = 1, limit = 5 } = req.query;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const numericPage = Math.max(1, Number(page) || 1);
		const numericLimit = Math.max(1, Number(limit) || 5);
		const leadObjectId = new mongoose.Types.ObjectId(leadId);
		const isAdmin = req.user.role !== rolesValues.Caller;

		const leadAccessQuery = {
			_id: leadObjectId,
			isDeleted: { $ne: true },
		};

		if (!isAdmin) {
			leadAccessQuery.assignedCaller = new mongoose.Types.ObjectId(
				req.user._id
			);
		}

		const accessibleLead = await Lead.findOne(leadAccessQuery, { _id: 1 });

		if (!accessibleLead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		const query = { leadId: leadObjectId };

		const [total, callLogs] = await Promise.all([
			CallLogs.countDocuments(query),
			CallLogs.find(query)
				.populate("callerId", "firstName lastName")
				.sort({ callDate: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit),
		]);

		const callLogsForResponse = await Promise.all(
			callLogs.map(log =>
				mapCallLogForResponse({
					log,
					currentUserId: req.user._id,
					isAdmin,
				})
			)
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

		const counts = await Lead.aggregate([
			{
				$match: {
					campaignId: new mongoose.Types.ObjectId(campaignId),
					isDeleted: { $ne: true },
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
			return res.status(400).json({
				message: "Invalid lead IDs provided.",
			});
		}

		//fetch current leads to know each one
		const existingLeads = await Lead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isDeleted: { $ne: true },
			},
			{ _id: 1, assignedCaller: 1, stage: 1 }
		);

		if (existingLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const now = new Date();
		const callerObjectId = new mongoose.Types.ObjectId(callerId);

		const bulkOps = existingLeads.map(lead => {
			const callerFrom = lead.assignedCaller ?? null;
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
						stage: stage ?? lead.stage,
						assignedBy: req.user._id,
						timestamp: now,
					},
				};
			}

			return {
				updateOne: {
					filter: { _id: lead._id },
					update,
				},
			};
		});

		const result = await Lead.bulkWrite(bulkOps);

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_CALLER_ASSIGNED,
			summary: `Caller assigned to ${result.modifiedCount} Leads`,
			campaignId,
			leadIds: validIds,
			metadata: {
				callerId,
			},
		});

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
			return res.status(400).json({
				message: "Invalid lead IDs provided.",
			});
		}

		const existingLeads = await Lead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				stage: currentStage,
				isDeleted: { $ne: true },
			},
			{ _id: 1, assignedCaller: 1 }
		);

		if (existingLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const now = new Date();

		const bulkOps = existingLeads.map(lead => {
			const callerFrom = lead.assignedCaller ?? null;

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
					filter: { _id: lead._id },
					update,
				},
			};
		});

		const result = await Lead.bulkWrite(bulkOps);

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_STAGE_CHANGED,
			summary: `${result.modifiedCount} Leads moved from Stage ${currentStage} to Stage ${nextStage}`,
			campaignId,
			leadIds: validIds,
			metadata: {
				changedStage: {
					from: currentStage,
					to: nextStage,
				},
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
			return res.status(400).json({
				message: "Invalid lead IDs provided.",
			});
		}

		const existingLeads = await Lead.find(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				stage: Number(currentStage),
				isDeleted: { $ne: true },
			},
			{ _id: 1, assignedCaller: 1 }
		);

		if (existingLeads.length === 0) {
			return res.status(404).json({ message: "No leads found." });
		}

		const now = new Date();

		const bulkOps = existingLeads.map(lead => {
			const callerFrom = lead.assignedCaller ?? null;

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
					filter: { _id: lead._id },
					update,
				},
			};
		});

		const result = await Lead.bulkWrite(bulkOps);

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_STAGE_CHANGED,
			summary: `${result.modifiedCount} Leads moved back from Stage ${currentStage} to Stage ${prevStage}`,
			campaignId,
			leadIds: validIds,
			metadata: {
				changedStage: {
					from: Number(currentStage),
					to: prevStage,
				},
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
		} = req.body;

		if (!firstName?.trim()) {
			return res.status(400).json({ message: "First name is required." });
		}
		if (firstName && firstName.length > 50) {
			return res.status(400).json({
				message: "First name cannot exceed 50 characters.",
			});
		}

		if (middleName && middleName.length > 50) {
			return res.status(400).json({
				message: "Middle name cannot exceed 50 characters.",
			});
		}

		if (lastName && lastName.length > 50) {
			return res.status(400).json({
				message: "Last name cannot exceed 50 characters.",
			});
		}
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
		) {
			return res.status(400).json({
				message: "At least one mobile number is required.",
			});
		}

		if (marksObtained < 0) {
			return res.status(400).json({
				message: "Marks cannot be negative.",
			});
		}

		const oldLead = await Lead.findOne({
			_id: leadId,
			isDeleted: { $ne: true },
		});

		if (!oldLead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		const oldCallerId = oldLead.assignedCaller?.toString() ?? null;
		const newCallerId =
			req.user.role === rolesValues.Caller
				? oldCallerId
				: callerId !== undefined
					? callerId && mongoose.Types.ObjectId.isValid(callerId)
						? callerId.toString()
						: null
					: oldCallerId;
		const callerChanged = oldCallerId !== newCallerId;

		let callerHistoryEntry = null;

		if (callerChanged) {
			let action;
			if (!oldCallerId && newCallerId) {
				action = "assigned";
			} else if (oldCallerId && newCallerId) {
				action = "reassigned";
			} else if (oldCallerId && !newCallerId) {
				action = "removed";
			}

			callerHistoryEntry = {
				action,
				callerFrom: oldCallerId
					? new mongoose.Types.ObjectId(oldCallerId)
					: null,
				callerTo: newCallerId
					? new mongoose.Types.ObjectId(newCallerId)
					: null,
				stage: oldLead.stage,
				assignedBy: req.user._id,
				timestamp: new Date(),
			};
		}

		const updateData = {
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
			sourceOfLead:
				req.user.role === rolesValues.Admin
					? sourceOfLead
					: oldLead.sourceOfLead,
			contactPerson,
			marksObtained,
			dateOfTest: dateOfTest || null,
			placeOfTest,
			interestedInEngineering,
			bootCampAttended,
			assignedCaller: newCallerId
				? new mongoose.Types.ObjectId(newCallerId)
				: null,
		};

		const updateQuery = { $set: updateData };

		const pushObj = {};

		if (callerHistoryEntry) {
			pushObj.callerHistory = callerHistoryEntry;
		}

		if (Object.keys(pushObj).length > 0) {
			updateQuery.$push = pushObj;
		}

		const updatedLead = await Lead.findOneAndUpdate(
			{ _id: leadId, isDeleted: { $ne: true } },
			updateQuery,
			{ returnDocument: "after" }
		)
			.populate("assignedCaller", "firstName lastName")
			.populate("remarks.updatedBy", "firstName lastName");

		if (!updatedLead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		const changedFields = detectLeadChanges(
			oldLead,
			req.body,
			callerChanged,
			oldCallerId,
			newCallerId
		);

		if (Object.keys(changedFields).length > 0) {
			await logActivity({
				createdBy: req.user,
				action: activityLogActions.LEAD_UPDATED,
				summary:
					`Lead ${updatedLead.firstName} ${updatedLead.lastName ?? ""} updated`.trim(),
				campaignId: updatedLead.campaignId,
				leadIds: [updatedLead._id],
				metadata: {
					changedFields,
				},
			});
		}

		const isAdmin = req.user.role !== rolesValues.Caller;

		return res.status(200).json({
			success: true,
			data: {
				_id: updatedLead._id,
				firstName: updatedLead.firstName,
				middleName: updatedLead.middleName,
				lastName: updatedLead.lastName,
				stage: updatedLead.stage,
				leadStatus: updatedLead.leadStatus,
				studentMobile: updatedLead.studentMobile,
				parentMobile: updatedLead.parentMobile,
				whatsappNumber: updatedLead.whatsappNumber,
				city: updatedLead.city,
				class: updatedLead.class,
				stream: updatedLead.stream,
				schoolName: updatedLead.schoolName,
				contactPerson: updatedLead.contactPerson,
				marksObtained: updatedLead.marksObtained,
				dateOfTest: updatedLead.dateOfTest,
				placeOfTest: updatedLead.placeOfTest,
				interestedInEngineering: updatedLead.interestedInEngineering,
				bootCampAttended: updatedLead.bootCampAttended,
				lastCallDate: updatedLead.lastCallDate,
				remarks: updatedLead.remarks,
				createdAt: updatedLead.createdAt,
				...(isAdmin && {
					sourceOfLead: updatedLead.sourceOfLead,
					assignedCaller: updatedLead.assignedCaller,
					callerHistory: updatedLead.callerHistory,
				}),
			},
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
		} = req.body;

		if (!remarks?.trim())
			return res.status(400).json({ message: "Remark is required." });

		const lead = await Lead.findOne({
			_id: leadId,
			isDeleted: { $ne: true },
		});

		if (!lead) return res.status(404).json({ message: "Lead not found." });

		const updateQuery = {
			$push: {
				remarks: {
					message: remarks.trim(),
					stage: lead.stage,
					updatedBy: req.user._id,
					timestamp: new Date(),
				},
			},
		};

		if (leadStatus !== undefined) {
			updateQuery.$set = {
				leadStatus: Number(leadStatus),
				lastCallDate: new Date(),
			};
		}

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
			const isValid = allowedExtensions.includes(ext);

			if (!isValid) {
				return res.status(400).json({
					message: "Only audio files are allowed.",
				});
			}
		}

		await Lead.findByIdAndUpdate(leadId, updateQuery);

		const callLog = await CallLogs.create({
			campaignId: lead.campaignId,
			leadId: lead._id,
			callerId: req.user._id,
			leadStatusAfterCall: Number(leadStatus ?? lead.leadStatus),
			stage: lead.stage,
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
		});

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.CALL_LOG_ADDED,
			summary:
				`Call logged for ${lead.firstName} ${lead.lastName ?? ""}`.trim(),
			campaignId: lead.campaignId,
			leadIds: [lead._id],
			metadata: {
				callLogId: callLog._id,
				leadStatusBefore: lead.leadStatus,
				leadStatusAfter: Number(leadStatus ?? lead.leadStatus),
				hasRecording: !!callRecordingUrl,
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
		const { id: leadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const lead = await Lead.findOneAndUpdate(
			{ _id: leadId, isDeleted: { $ne: true } },
			{ $set: { isDeleted: true } },
			{ new: true }
		);

		if (!lead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		await Campaign.findByIdAndUpdate(lead.campaignId, {
			$inc: { leadCount: -1 },
		});

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_DELETED,
			summary: `Lead deleted`.trim(),
			campaignId: lead.campaignId,
			leadIds: [lead._id],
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

		const result = await Lead.updateMany(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				isDeleted: { $ne: true },
			},
			{ $set: { isDeleted: true } }
		);

		await Campaign.findByIdAndUpdate(campaignId, {
			$inc: { leadCount: -result.modifiedCount },
		});

		await logActivity({
			createdBy: req.user,
			action: activityLogActions.LEAD_BULK_DELETED,
			summary: `${result.modifiedCount} Leads deleted`,
			campaignId,
			leadIds: validIds,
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
		const { leadId, filename } = req.query;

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
