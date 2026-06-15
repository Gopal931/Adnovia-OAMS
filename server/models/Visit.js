import mongoose from "mongoose";

const visitSchema = new mongoose.Schema(
	{
		// ── Core references ───────────────────────────────────────────────
		assignment: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "OutreachAssignment", // was "Assignment" — fix ref name
			required: true,
		},
		location: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Location",
			required: true,
		},

		// ── Visit-specific fields (not available anywhere else) ───────────
		followUpDate: { type: Date },
		travelKm: { type: Number, default: 0 },
		outcome: { type: String, trim: true },
		travelDetails: { type: String, trim: true },
		remarks: { type: String, trim: true },
	},
	{ timestamps: true }
);

visitSchema.index({ assignment: 1 });
visitSchema.index({ location: 1 });
visitSchema.index({ date: -1 });

export const Visit = mongoose.model("Visit", visitSchema);
