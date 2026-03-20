import express from "express";
const router = express.Router();
import { checkLogin } from "../middleware/auth.js";
import {
	loginUser,
	logout,
	sessionInfo,
	updatePassword,
	forgotPassword,
	resetPassword,
	validateResetToken,
} from "../controllers/auth.controller.js";

router.post("/login", loginUser);

router.post("/logout", logout);

router.get("/session", checkLogin, sessionInfo);
router.post("/update-password", checkLogin, updatePassword);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.get("/validate-reset-token/:token", validateResetToken);

export default router;
