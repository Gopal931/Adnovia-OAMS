import OutreachAssignment from "../models/OutreachAssignment.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import { permissionValues } from "../constants/index.js";

export const createOutreachAssignment = async (req, res) => {
	try {
		const {
			locationType,
			centerName,
			city,
			reviewedBy,
			reason,
			date,
			executive,
			address,
			members,
		} = req.body;

		const newAssignment = new OutreachAssignment({
			centerName: centerName,
			city,
			address,
			locationType,
			reviewedBy,
			reason,
			date,
			executive_details: executive,
			members,
		});

		await newAssignment.save();
		if (reviewedBy) {
			await User.updateOne(
				{
					_id: reviewedBy,
					permissions: { $ne: permissionValues.Reviewer },
				},
				{ $addToSet: { permissions: permissionValues.Reviewer } }
			);
		}

		if (executive) {
			await User.updateOne(
				{
					_id: executive,
					permissions: { $ne: permissionValues.OE },
				},
				{ $addToSet: { permissions: permissionValues.OE } }
			);
		}

		res.status(201).json({
			message: "Outreach assignment created successfully",
			data: newAssignment,
		});
	} catch (error) {
		console.error("Error creating outreach assignment:", error);
		res.status(500).json({
			message: "Failed to create outreach assignment",
		});
	}
};

export const getAssignments = async (req, res) => {
	try {
		const {
			page = 1,
			limit = 10,
			status,
			search,
			locationType,
			startDate,
			endDate,
		} = req.query;

		const skip = (Number(page) - 1) * Number(limit);

		const match = { isActive: true };

		if (status) match.status = status;

		if (startDate && endDate) {
			match.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
		}

		// Search directly on centerName and city (no Location collection needed)
		if (search) {
			const rx = { $regex: search, $options: "i" };
			match.$or = [{ centerName: rx }, { city: rx }];
		}

		// Filter locationType directly on the document
		if (locationType) {
			match.locationType = locationType.toLowerCase();
		}

		const pipeline = [];

		pipeline.push({ $match: match });

		pipeline.push(
			{
				$lookup: {
					from: "users",
					localField: "reviewedBy",
					foreignField: "_id",
					as: "reviewedBy",
				},
			},
			{
				$unwind: {
					path: "$reviewedBy",
					preserveNullAndEmptyArrays: true,
				},
			},
			{
				$lookup: {
					from: "users",
					localField: "executive_details",
					foreignField: "_id",
					as: "executive_details",
				},
			},
			{
				$unwind: {
					path: "$executive_details",
					preserveNullAndEmptyArrays: true,
				},
			},
			{
				$lookup: {
					from: "users",
					localField: "members",
					foreignField: "_id",
					as: "members",
				},
			}
		);

		pipeline.push(
			{ $sort: { createdAt: -1 } },
			{ $skip: skip },
			{ $limit: Number(limit) },
			{
				$project: {
					centerName: 1,
					city: 1,
					address: 1,
					locationType: 1,
					reason: 1,
					date: 1,
					status: 1,
					reviewedBy: {
						_id: 1,
						firstName: 1,
						lastName: 1,
						email: 1,
					},
					executive_details: {
						_id: 1,
						firstName: 1,
						lastName: 1,
					},
					"members._id": 1,
					"members.firstName": 1,
					"members.lastName": 1,
					"members.email": 1,
					"members.mobile": 1,
				},
			}
		);

		const data = await OutreachAssignment.aggregate(pipeline);

		return res.status(200).json({
			message: "Outreach assignments fetched successfully",
			data,
		});
	} catch (error) {
		console.error("Error fetching outreach assignments:", error);
		return res
			.status(500)
			.json({ message: "Failed to fetch outreach assignments" });
	}
};

export const updateOutreachAssignment = async (req, res) => {
	try {
		const { id } = req.params; // assignment _id
		const {
			locationType,
			centerName,
			city,
			address,
			reviewedBy,
			reason,
			date,
			executive,
			members,
		} = req.body;

		const updated = await OutreachAssignment.findByIdAndUpdate(
			id,
			{
				locationType,
				centerName,
				city,
				address,
				reviewedBy,
				reason,
				date,
				executive_details: executive,
				members,
			},
			{ new: true, runValidators: true }
		);

		if (!updated) {
			return res
				.status(404)
				.json({ message: "Outreach assignment not found" });
		}

		res.status(200).json({
			message: "Outreach assignment updated successfully",
			data: updated,
		});
	} catch (error) {
		console.error("Error updating outreach assignment:", error);
		res.status(500).json({
			message: "Failed to update outreach assignment",
		});
	}
};

export const deleteOutreachAssignment = async (req, res) => {
	try {
		const { id } = req.params;
		const deletedAssignment = await OutreachAssignment.findByIdAndUpdate(
			id,
			{ isActive: false },
			{ returnDocument: "after" }
		);

		if (!deletedAssignment) {
			return res.status(404).json({
				message: "Outreach assignment not found",
			});
		}
		res.status(200).json({
			message: "Outreach assignment deleted successfully",
		});
	} catch (error) {
		console.error("Error deleting outreach assignment:", error);
		res.status(500).json({
			message: "Failed to delete outreach assignment",
		});
	}
};

// GET /my-assignments — OE user sees only their assignments
export const getMyAssignments = async (req, res) => {
	try {
		const {
			page = 1,
			limit = 10,
			status,
			search,
			startDate,
			endDate,
		} = req.query;
		const skip = (Number(page) - 1) * Number(limit);
		const executiveId = new mongoose.Types.ObjectId(req.user._id);

		const match = { isActive: true, executive_details: executiveId };

		if (status) match.status = status;

		if (startDate && endDate) {
			match.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
		}

		if (search) {
			const rx = { $regex: search, $options: "i" };
			match.$or = [{ centerName: rx }, { city: rx }];
		}

		const pipeline = [
			{ $match: match },
			{
				$lookup: {
					from: "users",
					localField: "reviewedBy",
					foreignField: "_id",
					as: "_reviewedBy",
					pipeline: [{ $project: { firstName: 1, lastName: 1 } }],
				},
			},
			{
				$addFields: {
					reviewedBy: { $arrayElemAt: ["$_reviewedBy", 0] },
				},
			},
			{ $sort: { date: -1 } },
		];

		const countPipeline = [...pipeline, { $count: "total" }];

		pipeline.push(
			{ $skip: skip },
			{ $limit: Number(limit) },
			{
				$project: {
					location: {
						_id: "$_id",
						name: "$centerName",
						city: "$city",
						address: "$address",
						locationType: "$locationType",
					},
					reviewedBy: { _id: 1, firstName: 1, lastName: 1 },
					reason: 1,
					date: 1,
					status: 1,
					memberCount: { $size: { $ifNull: ["$members", []] } },
				},
			}
		);

		const [data, countResult] = await Promise.all([
			OutreachAssignment.aggregate(pipeline),
			OutreachAssignment.aggregate(countPipeline),
		]);

		const total = countResult[0]?.total ?? 0;

		return res.status(200).json({
			message: "My assignments fetched successfully",
			data,
			pagination: {
				total,
				page: Number(page),
				pages: Math.ceil(total / Number(limit)),
			},
		});
	} catch (error) {
		console.error("Error fetching my assignments:", error);
		return res.status(500).json({ message: "Failed to fetch assignments" });
	}
};

export const updateMyAssignmentStatus = async (req, res) => {
	try {
		const { id } = req.params;
		const { status } = req.body;
		const executiveId = req.user._id;

		if (!["pending", "completed", "cancelled"].includes(status)) {
			return res.status(400).json({ message: "Invalid status value" });
		}

		const assignment = await OutreachAssignment.findOneAndUpdate(
			{
				_id: id,
				executive_details: executiveId, // ensure OE can only update their own
				isActive: true,
			},
			{ status },
			{ new: true }
		);

		if (!assignment) {
			return res.status(404).json({
				message: "Assignment not found or not authorized",
			});
		}

		return res.status(200).json({
			message: "Assignment status updated successfully",
			data: assignment,
		});
	} catch (error) {
		console.error("Error updating assignment status:", error);
		return res.status(500).json({ message: "Failed to update status" });
	}
};

export const getAssignmentMembers = async (req, res) => {
	try {
		const { id } = req.params;
		const executiveId = req.user._id;

		if (!mongoose.Types.ObjectId.isValid(id)) {
			return res.status(400).json({ message: "Invalid assignment id" });
		}

		const assignment = await OutreachAssignment.findOne({
			_id: id,
			executive_details: executiveId, // OE can only see their own
			isActive: true,
		})
			.populate("members", "firstName lastName email mobile")
			.lean();

		if (!assignment) {
			return res.status(404).json({ message: "Assignment not found" });
		}

		return res.status(200).json({
			message: "Members fetched successfully",
			data: assignment.members,
			total: assignment.members.length,
		});
	} catch (error) {
		console.error("Error fetching assignment members:", error);
		return res.status(500).json({ message: "Failed to fetch members" });
	}
};
