import express from "express";
import mongoose from "mongoose";
import { Visit } from "../models/Visit.js";
import { Location } from "../models/Location.js";
import OutreachAssignment from "../models/OutreachAssignment.js";
import { checkLogin } from "../middleware/auth.js";

const router = express.Router();

// ── POST /api/outreach/locations
router.post("/api/outreach/locations", checkLogin, async (req, res) => {
	try {
		const {
			name,
			city,
			address,
			locationType,
			instituteDetails,
			shopDetails,
		} = req.body;

		if (!name || !locationType) {
			return res.status(400).json({
				success: false,
				message: "name and locationType are required",
			});
		}

		const location = await Location.create({
			name,
			city,
			address,
			locationType,
			...(locationType === "institute"
				? { instituteDetails: instituteDetails ?? null }
				: { shopDetails: shopDetails ?? null }),
		});

		return res.status(201).json({
			success: true,
			message: "Location created successfully",
			data: location,
		});
	} catch (error) {
		console.error("Error creating location:", error);
		return res
			.status(500)
			.json({ success: false, message: "Internal server error" });
	}
});

// ── GET /api/outreach/locations/search
router.get("/api/outreach/locations/search", checkLogin, async (req, res) => {
	try {
		const { q } = req.query;
		if (!q || typeof q !== "string" || !q.trim()) {
			return res.status(400).json({
				success: false,
				message: "Query parameter 'q' is required",
			});
		}

		const regex = new RegExp(q.trim(), "i");

		const locations = await Location.find({
			$or: [
				{ name: regex },
				{ city: regex },
				{ "instituteDetails.contactDetails.phone": regex },
				{ "shopDetails.contactDetails.phone": regex },
			],
		})
			.limit(20)
			.lean();

		return res.status(200).json({ success: true, data: locations });
	} catch (error) {
		console.error("Error searching locations:", error);
		return res
			.status(500)
			.json({ success: false, message: "Internal server error" });
	}
});

// ── POST /api/outreach/my-assignments/:assignmentId/visits
router.post(
	"/api/outreach/my-assignments/:assignmentId/visits",
	checkLogin,
	async (req, res) => {
		try {
			const { assignmentId } = req.params;

			if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
				return res
					.status(400)
					.json({ success: false, message: "Invalid assignment ID" });
			}

			const {
				locationId,
				followUpDate,
				travelKm,
				outcome,
				travelDetails,
				remarks,
				// institute-specific (for updating Location doc)
				board,
				ownershipType,
				contactPersonName,
				contactPersonEmail,
				contactPersonPhone,
				studentsPlus2,
				studentsNonMed,
				studentsCommerce,
				studentsArts,
				// shop-specific (for updating Location doc)
				pointOfContact,
				contactName,
				contactEmail,
				contactPhone,
				activityType,
			} = req.body;

			if (!locationId || !mongoose.Types.ObjectId.isValid(locationId)) {
				return res.status(400).json({
					success: false,
					message:
						"A valid locationId is required. Create the location first.",
				});
			}

			// ── Validate assignment exists
			const assignment = await OutreachAssignment.findById(assignmentId);
			if (!assignment) {
				return res
					.status(404)
					.json({ success: false, message: "Assignment not found" });
			}

			// ── Validate location exists
			const location = await Location.findById(locationId);
			if (!location) {
				return res
					.status(404)
					.json({ success: false, message: "Location not found" });
			}

			// ── Update Location with latest visit data
			if (location.locationType === "institute") {
				await Location.findByIdAndUpdate(locationId, {
					$set: {
						instituteDetails: {
							board: board || undefined,
							ownershipType: ownershipType || undefined,
							studentsCount: {
								plus2: Number(studentsPlus2) || 0,
								nonMedical: Number(studentsNonMed) || 0,
								commerce: Number(studentsCommerce) || 0,
								arts: Number(studentsArts) || 0,
							},
							contactDetails: [
								{
									name: contactPersonName,
									email: contactPersonEmail,
									phone: contactPersonPhone,
								},
							],
						},
					},
				});
			} else {
				await Location.findByIdAndUpdate(locationId, {
					$set: {
						shopDetails: {
							pointOfContact: pointOfContact || undefined,
							activityType: activityType || undefined,
							contactDetails: {
								name: contactName,
								email: contactEmail,
								phone: contactPhone,
							},
						},
					},
				});
			}

			// ── Create visit (only fields that exist in the model)
			const visit = await Visit.create({
				assignment: assignmentId,
				location: locationId,
				followUpDate: followUpDate ? new Date(followUpDate) : undefined,
				travelKm: Number(travelKm) || 0,
				outcome,
				travelDetails,
				remarks,
			});

			// ── Mark assignment as under_review
			await OutreachAssignment.findByIdAndUpdate(assignmentId, {
				$set: { status: "under_review" },
			});

			// ── Return visit with populated data 
			const populated = await Visit.findById(visit._id)
				.populate({
					path: "assignment",
					select: "centerName city address locationType reason date reviewedBy members status executive_details",
					populate: {
						path: "executive_details",
						select: "firstName lastName email",
					},
				})
				.populate({
					path: "location",
					select: "name city address locationType instituteDetails shopDetails",
				});

			return res.status(201).json({
				success: true,
				message: "Visit report created successfully",
				data: populated,
			});
		} catch (error) {
			console.error("Error creating visit:", error);
			return res
				.status(500)
				.json({ success: false, message: "Internal server error" });
		}
	}
);

// ── GET /api/outreach/my-assignments/:assignmentId/visits
router.get(
	"/api/outreach/my-assignments/:assignmentId/visits",
	checkLogin,
	async (req, res) => {
		try {
			const { assignmentId } = req.params;

			if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
				return res
					.status(400)
					.json({ success: false, message: "Invalid assignment ID" });
			}

			const visits = await Visit.find({ assignment: assignmentId })
				.populate({
					path: "assignment",
					select: "centerName city address locationType reason date status executive_details",
					populate: {
						path: "executive_details",
						select: "firstName lastName email",
					},
				})
				.populate({
					path: "location",
					select: "name city address locationType instituteDetails shopDetails",
				})
				.sort({ createdAt: -1 })
				.lean();

			return res.status(200).json({ success: true, data: visits });
		} catch (error) {
			console.error("Error fetching visits:", error);
			return res
				.status(500)
				.json({ success: false, message: "Internal server error" });
		}
	}
);

// ── GET /api/outreach/visit-reports
// Query params: page, pageSize, search, status, outcome, locationType, startDate, endDate, executive
router.get("/api/outreach/visit-reports", checkLogin, async (req, res) => {
	try {
		const {
			page = 1,
			pageSize = 10,
			search = "",
			status,
			outcome,
			locationType,
			startDate,
			endDate,
		} = req.query;

		const skip = (Number(page) - 1) * Number(pageSize);
		const limit = Number(pageSize);

		const visitMatch = {};
		if (outcome) visitMatch.outcome = outcome;

		const pipeline = [
			{ $match: visitMatch },

			// Join assignment
			{
				$lookup: {
					from: "outreachassignments",
					localField: "assignment",
					foreignField: "_id",
					as: "_assign",
					pipeline: [
						{
							$project: {
								centerName: 1,
								city: 1,
								address: 1,
								locationType: 1,
								reason: 1,
								date: 1,
								status: 1,
								executive_details: 1,
							},
						},
					],
				},
			},
			{ $addFields: { assignment: { $arrayElemAt: ["$_assign", 0] } } },

			// ── Filter to only this user's assignments ─────────────────────
			{
				$match: {
					"assignment.executive_details": new mongoose.Types.ObjectId(
						req.user._id
					),
				},
			},

			// Remaining filters
			...(status ? [{ $match: { "assignment.status": status } }] : []),
			...(locationType
				? [{ $match: { "assignment.locationType": locationType } }]
				: []),
			...(startDate || endDate
				? [
						{
							$match: {
								"assignment.date": {
									...(startDate
										? { $gte: new Date(startDate) }
										: {}),
									...(endDate
										? {
												$lte: (() => {
													const d = new Date(endDate);
													d.setHours(23, 59, 59, 999);
													return d;
												})(),
											}
										: {}),
								},
							},
						},
					]
				: []),

			// Populate executive details
			{
				$lookup: {
					from: "users",
					localField: "assignment.executive_details",
					foreignField: "_id",
					as: "_exec",
					pipeline: [
						{ $project: { firstName: 1, lastName: 1, email: 1 } },
					],
				},
			},
			{
				$addFields: {
					"assignment.executive_details": {
						$arrayElemAt: ["$_exec", 0],
					},
				},
			},

			// Join location
			{
				$lookup: {
					from: "locations",
					localField: "location",
					foreignField: "_id",
					as: "_loc",
					pipeline: [
						{
							$project: {
								name: 1,
								city: 1,
								address: 1,
								locationType: 1,
								instituteDetails: 1,
								shopDetails: 1,
							},
						},
					],
				},
			},
			{ $addFields: { location: { $arrayElemAt: ["$_loc", 0] } } },

			// Search across location fields
			...(search.trim()
				? [
						{
							$match: {
								$or: [
									{
										"location.name": new RegExp(
											search.trim(),
											"i"
										),
									},
									{
										"location.city": new RegExp(
											search.trim(),
											"i"
										),
									},
									{
										"location.instituteDetails.contactDetails.name":
											new RegExp(search.trim(), "i"),
									},
									{
										"location.instituteDetails.contactDetails.phone":
											new RegExp(search.trim(), "i"),
									},
									{
										"location.shopDetails.contactDetails.name":
											new RegExp(search.trim(), "i"),
									},
									{
										"location.shopDetails.contactDetails.phone":
											new RegExp(search.trim(), "i"),
									},
								],
							},
						},
					]
				: []),

			{ $project: { _assign: 0, _exec: 0, _loc: 0 } },
			{ $sort: { createdAt: -1 } },
			{
				$facet: {
					data: [{ $skip: skip }, { $limit: limit }],
					totalCount: [{ $count: "count" }],
				},
			},
		];

		const [result] = await Visit.aggregate(pipeline);

		return res.json({
			success: true,
			visits: result?.data ?? [],
			total: result?.totalCount[0]?.count ?? 0,
		});
	} catch (err) {
		console.error("visit-reports error:", err);
		return res
			.status(500)
			.json({ success: false, message: "Internal server error" });
	}
});

export default router;
