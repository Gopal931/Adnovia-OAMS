import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";
import { leadValidationSchema } from "../validations/lead.validation.js";
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

export const uploadLeadBatch = async (req, res) => {
	try {
		const { id: campaignId } = req.params;
		const { leads, batchNumber, totalBatches } = req.body;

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
			status: "completed",
		});

		if (existingOperation) {
			console.log(`Batch ${batchNumber} already completed, skipping`);
			return res.status(200).json({
				success: true,
				saved: existingOperation.leadIds?.length ?? 0,
				failed: 0,
				batchNumber,
				totalBatches,
				skipped: true,
			});
		}

		const operation = await Operation.create({
			campaignId,
			uploadedBy: req.user._id,
			batchNumber,
			totalBatches,
			totalLeads: leads.length,
			status: "pending",
		});

		const { valid: zodValid, failed: zodFailed } = validateLeads(leads);

		let insertedLeads = [];
		let writeErrors = [];

		if (zodValid.length > 0) {
			const mappedLeads = zodValid.map(lead => ({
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
				data,
				failedReason,
			})),
			...writeErrors.map(e => ({
				campaignId: new mongoose.Types.ObjectId(campaignId),
				operationId: operation._id,
				uploadedBy: req.user._id,
				data: zodValid[e.index],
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

			return res.status(200).json({
				success: true,
				saved: 0,
				failed: failedDocs.length,
				batchNumber,
				totalBatches,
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
			`Batch ${batchNumber}/${totalBatches} done — ${insertedLeads.length} saved, ${failedDocs.length} failed`
		);

		return res.status(200).json({
			success: true,
			saved: insertedLeads.length,
			failed: failedDocs.length,
			batchNumber,
			totalBatches,
		});
	} catch (err) {
		console.error("uploadLeadBatch error:", err);
		res.status(500).json({
			message:
				"Unable to process your upload right now. Please try again in a moment.",
		});
	}
};

export const getFailedLeads = async (req, res) => {
	try {
		const { id: campaignId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
			});
		}

		const failedLeads = await FailedLead.find({ campaignId }).sort({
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

export const deleteFailedLeads = async (req, res) => {
	try {
		const { id: campaignId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({
				message: "Something went wrong. Please go back and try again.",
			});
		}

		await FailedLead.deleteMany({ campaignId });

		res.status(200).json({
			success: true,
			message: "Failed leads cleared successfully.",
		});
	} catch (err) {
		console.error("deleteFailedLeads error:", err);
		res.status(500).json({
			message: "Failed to clear failed leads. Please try again.",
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

		if (stage) query.stage = Number(stage);
		if (stream) query.stream = stream;
		if (classVal) query.class = classVal;
		if (leadStatus) query.leadStatus = leadStatus;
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
				.populate("assignedCaller", "firstName lastName")
				.sort({ createdAt: -1, _id: -1 })
				.skip((numericPage - 1) * numericLimit)
				.limit(numericLimit),
			Lead.countDocuments(query),
		]);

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

		const validIds = leadIds.filter(id =>
			mongoose.Types.ObjectId.isValid(id)
		);

		if (validIds.length === 0) {
			return res.status(400).json({
				message: "Invalid lead IDs provided.",
			});
		}

		const result = await Lead.updateMany(
			{
				_id: { $in: validIds },
				campaignId: new mongoose.Types.ObjectId(campaignId),
				stage: currentStage,
			},
			{ $set: { stage: nextStage } }
		);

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

export const assignCallerToLeads = async (req, res) => {
	try {
		const { leadIds, callerId, campaignId } = req.body;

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

		const validIds = leadIds.filter(id =>
			mongoose.Types.ObjectId.isValid(id)
		);

		if (validIds.length === 0) {
			return res.status(400).json({
				message: "Invalid lead IDs provided.",
			});
		}

		const result = await Lead.updateMany(
			{ _id: { $in: validIds } },
			{ $set: { assignedCaller: new mongoose.Types.ObjectId(callerId) } }
		);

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
				stage: Number(currentStage),
			},
			{ $set: { stage: prevStage } }
		);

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
			leadStatus,
			studentMobile,
			parentMobile,
			whatsappNumber,
			city,
			class: classVal,
			stream,
			schoolName,
			sourceOfLead,
			callerId,
		} = req.body;

		if (!firstName?.trim()) {
			return res.status(400).json({ message: "First name is required." });
		}

		if (
			!studentMobile?.trim() &&
			!parentMobile?.trim() &&
			!whatsappNumber?.trim()
		) {
			return res.status(400).json({
				message: "At least one mobile number is required.",
			});
		}

		const updateData = {
			firstName,
			middleName,
			lastName,
			leadStatus,
			studentMobile,
			parentMobile,
			whatsappNumber,
			city,
			class: classVal,
			stream,
			schoolName,
			sourceOfLead,
		};

		if (callerId && mongoose.Types.ObjectId.isValid(callerId)) {
			updateData.assignedCaller = new mongoose.Types.ObjectId(callerId);
		} else {
			updateData.assignedCaller = null;
		}

		const updatedLead = await Lead.findOneAndUpdate(
			{
				_id: leadId,
				isDeleted: { $ne: true },
			},
			{ $set: updateData },
			{ new: true }
		).populate("assignedCaller", "firstName lastName");

		if (!updatedLead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		return res.status(200).json({
			success: true,
			data: updatedLead,
			message: "Lead updated successfully.",
		});
	} catch (err) {
		console.error("updateLead error:", err);
		res.status(500).json({
			message: "Failed to update lead. Please try again.",
		});
	}
};

export const deleteLead = async (req, res) => {
	try {
		const { id: leadId } = req.params;

		if (!mongoose.Types.ObjectId.isValid(leadId)) {
			return res.status(400).json({ message: "Invalid lead ID." });
		}

		const lead = await Lead.findOne({
			_id: leadId,
			isDeleted: { $ne: true },
		});

		if (!lead) {
			return res.status(404).json({ message: "Lead not found." });
		}

		lead.isDeleted = true;
		await lead.save();

		await Campaign.findByIdAndUpdate(lead.campaignId, {
			$inc: { leadCount: -1 },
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
