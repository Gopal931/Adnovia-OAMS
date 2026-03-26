import * as XLSX from "xlsx";
import { z } from "zod";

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
		firstName: z.string().min(1, "First name is required"),
		middleName: z.string().optional().or(z.literal("")),
		lastName: z.string().optional().or(z.literal("")),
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
			const sheet = workbook.Sheets[workbook.SheetNames[0]];
			const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
				sheet,
				{ defval: "" }
			);

			const valid: (Lead & { id: string })[] = [];
			const invalid: ({ id: string; errors: string } & Record<
				string,
				unknown
			>)[] = [];

			for (let i = 0; i < json.length; i++) {
				const remapped = remapRow(json[i]);
				const parsed = leadValidationSchema.safeParse(remapped);

				if (parsed.success) {
					valid.push({ ...parsed.data, id: `v-${i}` });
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
