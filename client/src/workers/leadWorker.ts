import * as XLSX from "xlsx";
import { z } from "zod";

type InvalidLeadRow = { id: string; errors: string } & Record<string, unknown>;
const HEADER_MAP: Record<string, string> = {
	"First Name": "firstName",
	"Middle Name": "middleName",
	"Last Name": "lastName",
	"Source of lead": "sourceOfLead",
	City: "city",
	Class: "class",
	Stream: "stream",
	"School Name": "schoolName",
	"Student Mobile Number": "studentMobile",
	"Parent Mobile Number": "parentMobile",
	"Whatsapp Number": "whatsappNumber",
	"Contact Person": "contactPerson",
};

const leadValidationSchema = z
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
			message:
				"At least one contact number is required (student, parent, or WhatsApp)",
			path: ["studentMobile"],
		}
	);

type Lead = z.infer<typeof leadValidationSchema>;

type ZodValidLead = {
	lead: Lead & { id: string };
	originalRow: Record<string, unknown>;
};

function remapRow(row: Record<string, unknown>): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const [excelKey, value] of Object.entries(row)) {
		const schemaKey = HEADER_MAP[excelKey];
		if (schemaKey) result[schemaKey] = value;
	}
	return result;
}

self.onmessage = e => {
	const file = e.data;
	const reader = new FileReader();

	reader.onload = evt => {
		try {
			const data = evt.target?.result;
			if (!data) {
				self.postMessage({
					type: "ERROR",
					message: "Failed to read file",
				});
				return;
			}

			const workbook = XLSX.read(data, {
				type: "array",
				cellDates: true,
			});
			if (workbook.SheetNames.length === 0) {
				self.postMessage({
					type: "ERROR",
					message: "No sheets found in file",
				});
				return;
			}

			const sheet = workbook.Sheets[workbook.SheetNames[0]];
			const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
				sheet,
				{ defval: "" }
			);

			const zodValid: ZodValidLead[] = [];
			const invalid: InvalidLeadRow[] = [];

			for (let i = 0; i < json.length; i++) {
				const remapped = remapRow(json[i]);
				const parsed = leadValidationSchema.safeParse(remapped);

				if (parsed.success) {
					zodValid.push({
						lead: { ...parsed.data, id: `v-${i}` },
						originalRow: json[i],
					});
				} else {
					const flat = parsed.error.flatten();
					const fieldPart = Object.entries(flat.fieldErrors)
						.map(([field, msg]) => `${field}: ${msg?.join(", ")}`)
						.join(" | ");
					const formPart = flat.formErrors.join(" | ");
					const errors = [fieldPart, formPart]
						.filter(Boolean)
						.join(" | ");

					invalid.push({ ...json[i], id: `inv-${i}`, errors });
				}
			}

			const valid: (Lead & { id: string })[] = [];
			const seenMap = new Map<string, Set<string>>();

			for (const lead of zodValid) {
				const leadName = lead.lead.firstName.trim().toLowerCase();

				const leadMobiles = [
					lead.lead.studentMobile,
					lead.lead.parentMobile,
					lead.lead.whatsappNumber,
				].filter(Boolean) as string[];

				const isDuplicate =
					seenMap.has(leadName) &&
					leadMobiles.some(m => seenMap.get(leadName)!.has(m));

				if (isDuplicate) {
					invalid.push({
						...lead.originalRow,
						id: lead.lead.id,
						errors: "Duplicate lead - same name and mobile number already exists in this file",
					});
				} else {
					if (!seenMap.has(leadName)) {
						seenMap.set(leadName, new Set());
					}
					leadMobiles.forEach(m => seenMap.get(leadName)!.add(m));
					valid.push(lead.lead);
				}
			}

			self.postMessage({ type: "DONE", valid, invalid });
		} catch {
			self.postMessage({
				type: "ERROR",
				message: "Failed to process file",
			});
		}
	};

	reader.onerror = () => {
		self.postMessage({ type: "ERROR", message: "Failed to read file" });
	};

	reader.readAsArrayBuffer(file);
};
