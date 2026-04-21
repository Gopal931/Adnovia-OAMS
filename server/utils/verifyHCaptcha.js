import { APP_CONFIG } from "../config/env.js";

export const verifyHCaptcha = async token => {
	try {
		const response = await fetch("https://hcaptcha.com/siteverify", {
			method: "POST",
			headers: {
				"Content-Type": "application/x-www-form-urlencoded",
			},
			body: new URLSearchParams({
				secret: APP_CONFIG.HCAPTCHA_SECRET,
				response: token,
			}),
		});

		const data = await response.json();

		return data.success;
	} catch (error) {
		console.error("Captcha verification error:", error);
		return false;
	}
};
