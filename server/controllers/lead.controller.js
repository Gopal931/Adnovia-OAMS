import mongoose from "mongoose";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";
import { Operation } from "../models/Operation.js";
import { FailedLead } from "../models/FailedLead.js";
import { leadValidationSchema } from "../validations/lead.validation.js";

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
		const { page = 1, limit = 10 } = req.query;

		if (!mongoose.Types.ObjectId.isValid(campaignId)) {
			return res.status(400).json({ message: "Invalid campaign id" });
		}

		const numericPage = Number(page);
		const numericLimit = Number(limit);

		const leads = await Lead.find({ campaignId })
			.sort({ createdAt: -1 })
			.skip((numericPage - 1) * numericLimit)
			.limit(numericLimit);

		const total = await Lead.countDocuments({ campaignId });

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
