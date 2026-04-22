import mongoose from "mongoose";
import { APP_CONFIG } from "../config/env.js";
import { Campaign } from "../models/Campaign.js";
import { Lead } from "../models/Lead.js";

const fixLeadCounts = async () => {
	const campaigns = await Campaign.find({}, { _id: 1, campaignName: 1 });
	console.log(`Found ${campaigns.length} campaigns to fix...`);

	let successfulUpdates = 0;
	let failedUpdates = 0;

	for (const campaign of campaigns) {
		try {
			const realCount = await Lead.countDocuments({
				campaignId: campaign._id,
				isDeleted: { $ne: true },
			});

			await Campaign.findByIdAndUpdate(campaign._id, {
				$set: { leadCount: realCount },
			});

			console.log(`"${campaign.campaignName}" leadCount is ${realCount}`);
			successfulUpdates++;
		} catch (error) {
			console.error(
				`Failed to update leadCount for campaign "${campaign.campaignName}" (${campaign._id}):`,
				error
			);
			failedUpdates++;
		}
	}

	console.log(
		`Migration summary: ${successfulUpdates} successful updates, ${failedUpdates} failed updates.`
	);

	if (failedUpdates > 0) {
		throw new Error("Some campaign lead counts failed to update.");
	}

	console.log("All lead counts fixed!");
};

const runMigration = async version => {
	try {
		await mongoose.connect(APP_CONFIG.MONGO_URI);
		console.log("DB Connected");
		console.log(`Running migration version: ${version}`);

		switch (version) {
			case "1.0.0":
				await fixLeadCounts();
				break;

			default:
				console.log(`No migration found for version: ${version}`);
				break;
		}

		await mongoose.disconnect();
		console.log(`Migration ${version} completed successfully!`);
		process.exit(0);
	} catch (error) {
		console.error("Migration failed:", error);
		await mongoose.disconnect();
		process.exit(1);
	}
};

const version = "1.0.0";
runMigration(version);
