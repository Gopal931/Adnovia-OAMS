import express from "express";
import { checkLogin, checkIsAdmin } from "../middleware/auth.js";
const router = express.Router();
import {
	createUser,
	deleteUser,
	getUsers,
	updateUser,
	updateUserStatus,
} from "../controllers/user.controller.js";

router.post("/create-user", checkLogin, checkIsAdmin, createUser);
router.put("/update-user/:id", checkLogin, checkIsAdmin, updateUser);
router.patch("/:id/status", checkLogin, checkIsAdmin, updateUserStatus);
router.delete("/delete-user/:id", checkLogin, checkIsAdmin, deleteUser);
router.get("/get-users", checkLogin, getUsers);

export default router;
