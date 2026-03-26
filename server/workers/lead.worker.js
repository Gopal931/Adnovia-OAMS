import { Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { Lead } from "../models/Lead.js";
import { Operation } from "../models/Operation.js";
import { Campaign } from "../models/Campaign.js";
import { FailedLead } from "../models/FailedLead.js";
import { leadValidationSchema } from "../validations/lead.validation.js";
import mongoose from "mongoose";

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

export const startLeadWorker = () => {
	const worker = new Worker(
		"lead-upload",
		async job => {
			const { leads, campaignId, batchNumber, totalBatches, uploadedBy } =
				job.data;

			console.log(
				`Processing batch ${batchNumber}/${totalBatches} — ${leads.length} leads for campaign ${campaignId}`
			);

			let operation;
			try {
				operation = await Operation.create({
					campaignId,
					uploadedBy,
					batchNumber,
					totalBatches,
					totalLeads: leads.length,
					status: "pending",
				});
			} catch (err) {
				console.error(
					"Failed to create operation record:",
					err.message
				);
				throw err;
			}
			try {
				const { valid: zodValid, failed: zodFailed } =
					validateLeads(leads);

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
						uploadedBy,
						data,
						failedReason,
					})),
					...writeErrors.map(e => ({
						campaignId: new mongoose.Types.ObjectId(campaignId),
						operationId: operation._id,
						uploadedBy,
						data: zodValid[e.index],
						failedReason:
							e.errmsg || e.message || "Database write error",
					})),
				];

				if (failedDocs.length > 0) {
					try {
						await FailedLead.insertMany(failedDocs, {
							ordered: false,
						});
					} catch (failErr) {
						console.error(
							"Failed to save failed leads:",
							failErr.message
						);
					}
				}

				if (insertedLeads.length === 0) {
					await Operation.findByIdAndUpdate(operation._id, {
						status: "failed",
						failedReason: "All leads failed — db validation",
					});
					console.log(
						`Batch ${batchNumber}/${totalBatches} — all ${leads.length} leads failed`
					);
					return;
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
			} catch (err) {
				try {
					await Operation.findByIdAndUpdate(operation._id, {
						status: "failed",
						failedReason: err.message,
					});
				} catch (updateErr) {
					console.error(
						"Failed to update operation status:",
						updateErr.message
					);
				}

				console.error(
					`Batch ${batchNumber}/${totalBatches} failed:`,
					err.message
				);
				throw err;
			}
		},
		{
			connection: redis,
			concurrency: 5,
		}
	);

	worker.on("completed", job => console.log(`Job ${job.id} completed`));
	worker.on("failed", (job, err) =>
		console.error(`Job ${job?.id} failed — ${err.message}`)
	);
	worker.on("error", err => console.error("Worker error:", err.message));

	console.log("Lead worker started");
	return worker;
};
