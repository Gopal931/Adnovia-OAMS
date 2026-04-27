import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { spacesClient } from "../config/spaces.js";
import { APP_CONFIG } from "../config/env.js";

export const getSignedRecordingUrl = async fileUrl => {
	if (!fileUrl) return null;
	try {
		const baseUrl = `https://${APP_CONFIG.S3_SPACES_BUCKET}.${APP_CONFIG.S3_SPACES_REGION}.digitaloceanspaces.com/`;
		const key = fileUrl.replace(baseUrl, "");
		const command = new GetObjectCommand({
			Bucket: APP_CONFIG.S3_SPACES_BUCKET,
			Key: key,
		});
		return await getSignedUrl(spacesClient, command, { expiresIn: 3600 });
	} catch (err) {
		console.error("Failed to sign recording URL:", err);
		return null;
	}
};
