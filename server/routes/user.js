import express from "express";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";
const router = express.Router();
import { createUser } from "../controllers/user.controller.js";

router.post("/create-user", checkLogin, checkIsAdmin, createUser);

export default router;
