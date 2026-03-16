import express from "express";
const router = express.Router();
import { checkLogin } from "../middleware/auth.js";
import {
	loginUser,
	logout,
	sessionInfo,
} from "../controllers/auth.controller.js";

router.post("/login", loginUser);

router.post("/logout", logout);

router.get("/session", checkLogin, sessionInfo);

export default router;
