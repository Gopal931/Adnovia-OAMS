import { S3Client } from "@aws-sdk/client-s3";
import { APP_CONFIG } from "./env.js";

export const spacesClient = new S3Client({
	endpoint: APP_CONFIG.S3_SPACES_ENDPOINT,
	region: APP_CONFIG.S3_SPACES_REGION,
	credentials: {
		accessKeyId: APP_CONFIG.S3_SPACES_KEY,
		secretAccessKey: APP_CONFIG.S3_SPACES_SECRET,
	},
});
