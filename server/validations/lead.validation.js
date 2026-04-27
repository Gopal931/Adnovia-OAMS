import { z } from "zod";

export const leadValidationSchema = z
	.object({
		firstName: z
			.string()
			.min(1, "First name is required")
			.max(50, "First name cannot exceed 50 characters"),
		middleName: z
			.string()
			.max(50, "Middle name cannot exceed 50 characters")
			.optional()
			.or(z.literal("")),
		lastName: z
			.string()
			.max(50, "Last name cannot exceed 50 characters")
			.optional()
			.or(z.literal("")),
		sourceOfLead: z.enum(["School", "TTN", "Data Handover", "BTL"]),
		city: z.string().min(1, "City is required"),
		class: z.preprocess(val => String(val), z.enum(["11", "12"])),
		stream: z.enum(["Science", "Commerce", "Arts"]),
		schoolName: z.string().min(1, "School name is required"),
		studentMobile: z.preprocess(
			val => (val ? String(val) : undefined),
			z
				.string()
				.regex(/^[0-9]{10}$/, "Must be 10 digits")
				.optional()
		),
		parentMobile: z.preprocess(
			val => (val ? String(val) : undefined),
			z
				.string()
				.regex(/^[0-9]{10}$/, "Must be 10 digits")
				.optional()
		),
		whatsappNumber: z.preprocess(
			val => (val ? String(val) : undefined),
			z
				.string()
				.regex(/^[0-9]{10}$/, "Must be 10 digits")
				.optional()
		),
		contactPerson: z.string().min(1, "Contact person is required"),
	})
	.refine(
		data => data.studentMobile || data.parentMobile || data.whatsappNumber,
		{
			message: "At least one contact number is required",
			path: ["studentMobile"],
		}
	);
