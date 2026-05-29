import OutreachAssignment from "../models/OutreachAssignment.js";
import { Location } from "../models/Location.js";
import User from "../models/User.js";
import { permissionValues } from "../constants/index.js";
export const createOutreachAssignment = async (req, res) => {
	try {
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

		let location = await Location.findOne(
			{ name: centerName, locationType, city, address },
			{ _id: 1 }
		);
		if (!location) {
			location = await Location.create({
				name: centerName,
				locationType,
				city,
				address,
			});
		}

		const newAssignment = new OutreachAssignment({
			location: location._id,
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

		if (search) {
			const rx = { $regex: search, $options: "i" };
			const matched = await Location.find(
				{ $or: [{ name: rx }, { city: rx }, { address: rx }] },
				{ _id: 1 }
			).lean();

			if (matched.length === 0) {
				return res.status(200).json({
					message: "Outreach assignments fetched successfully",
					data: [],
				});
			}

			req._searchLocationIds = matched.map(l => l._id);
		}

		const match = { isActive: true };

		if (status) match.status = status;

		if (startDate && endDate) {
			match.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
		}

		if (req._searchLocationIds) {
			match.location = { $in: req._searchLocationIds };
		}

		const pipeline = [];

		if (Object.keys(match).length) pipeline.push({ $match: match });

		pipeline.push(
			{
				$lookup: {
					from: "locations",
					localField: "location",
					foreignField: "_id",
					as: "location",
				},
			},
			{ $unwind: { path: "$location", preserveNullAndEmptyArrays: true } }
		);

		if (locationType) {
			pipeline.push({
				$match: { "location.locationType": locationType.toLowerCase() },
			});
		}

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
			{ $sort: { date: -1 } },
			{ $skip: skip },
			{ $limit: Number(limit) },
			{ $match: { isActive: true } },
			{
				$project: {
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

					location: {
						_id: 1,
						name: 1,
						city: 1,
						address: 1,
						locationType: 1,
					},
					reason: 1,
					date: 1,
					status: 1,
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
		const { id } = req.params;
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

		let location = await Location.findByIdAndUpdate(
			id,
			{ name: centerName, locationType, city, address },
			{ returnDocument: "after" }
		);
		if (!location) {
			return res.status(404).json({
				message: "Location not found",
			});
		}

		const updateAssinment = new OutreachAssignment({
			location: location._id,
			reviewedBy,
			reason,
			date,
			executive_details: executive,
			members,
		});
		res.status(200).json({
			message: "Outreach assignment updated successfully",
			data: updateAssinment,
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

export const getAssignmentStats = async (req, res) => {
	try {
		const stats = await OutreachAssignment.aggregate([
			{ $match: { isActive: true } },
			{
				$group: {
					_id: "$status",
					count: { $sum: 1 },
				},
			},
			{
				$project: {
					status: "$_id",
					count: 1,
					_id: 0,
				},
			},
		]);

		const result = {
			pending: 0,
			completed: 0,
			cancelled: 0,
			total: 0,
		};

		for (const { status, count } of stats) {
			if (status && status in result) {
				result[status] = count;
				result.total += count;
			}
		}

		res.status(200).json(result);
	} catch (error) {
		console.error("Error fetching outreach assignment stats:", error);
		res.status(500).json({
			message: "Failed to fetch outreach assignment stats",
		});
	}
};
