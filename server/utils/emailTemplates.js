import ejs from "ejs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatesDir = path.join(__dirname, "../views/emails");

const logoPath = path.join(__dirname, "../assets/cq_logo_primary.png");
const CQ_LOGO = `data:image/png;base64,${fs.readFileSync(logoPath, { encoding: "base64" })}`;

export const newUserWelcomeTemplate = (
	firstName,
	lastName,
	email,
	password,
	frontendUrl
) => {
	return ejs.renderFile(path.join(templatesDir, "newUserWelcome.ejs"), {
		firstName,
		lastName,
		email,
		password,
		frontendUrl,
		logoUrl: CQ_LOGO,
	});
};

export const resetPasswordTemplate = (firstName, resetLink) => {
	return ejs.renderFile(path.join(templatesDir, "resetPassword.ejs"), {
		firstName,
		resetLink,
		logoUrl: CQ_LOGO,
	});
};
