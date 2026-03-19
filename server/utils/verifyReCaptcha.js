import { APP_CONFIG } from "../config/env.js";

export const verifyRecaptcha = async token => {
	try {
		const response = await fetch(
			"https://www.google.com/recaptcha/api/siteverify",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/x-www-form-urlencoded",
				},
				body: new URLSearchParams({
					secret: APP_CONFIG.RECAPTCHA_SECRET_KEY,
					response: token,
				}),
			}
		);

		const data = await response.json();

		return data.success;
	} catch (error) {
		console.error("Captcha verification error:", error);
		return false;
	}
};
