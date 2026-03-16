import express from "express";
const router = express.Router();
import { checkLogin } from "../middleware/auth.js";
import {
	loginUser,
	logout,
	sessionInfo,
	updatePassword,
} from "../controllers/auth.controller.js";

router.post("/login", loginUser);

router.post("/logout", logout);

router.get("/session", checkLogin, sessionInfo);
router.post("/update-password", checkLogin, updatePassword);

export default router;
