import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

config({
	path: fileURLToPath(new URL("../.env", import.meta.url)),
});

const envSchema = z.object({
	FRONTEND_URL: z.string().default("http://localhost:5173"),

	NODE_ENV: z
		.enum(["development", "test", "production"])
		.default("production"),

	MONGO_URI: z.string().default("mongodb://localhost:27017/OAMS"),

	PORT: z.coerce.number().int().positive().default(5005),

	ACCESS_TOKEN_SECRET: z.string().min(1).default("ACCESS_TOKEN"),

	ACCESS_TOKEN_EXPIRE_TIME: z.coerce.number().min(1).default(1209600), // * * 2 Weeks

	EMAIL_HOST: z.string().min(1),

	EMAIL_PORT: z.coerce.number().int().positive().default(1025),

	EMAIL_USER: z.string().default(""),

	EMAIL_PASS: z.string().default(""),

	EMAIL_FROM: z.string().email(),

	RECAPTCHA_SECRET_KEY: z.string().min(1),

	S3_SPACES_KEY: z.string().min(1),
	S3_SPACES_SECRET: z.string().min(1),
	S3_SPACES_REGION: z.string().min(1),
	S3_SPACES_BUCKET: z.string().min(1),
	S3_SPACES_ENDPOINT: z.string().url(),
});

const parsedEnv = envSchema.safeParse(process.env);
if (parsedEnv.error) {
	console.error(JSON.stringify(parsedEnv.error, null, 2));
	throw new Error("Env is not properly set upped", parsedEnv.error);
}

export const APP_CONFIG = {
	...parsedEnv.data,
	isDevelopment: parsedEnv.data.NODE_ENV === "development",
	isProduction: parsedEnv.data.NODE_ENV === "production",
	isTest: parsedEnv.data.NODE_ENV === "test",
};
