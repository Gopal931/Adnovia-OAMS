export const roleValues = {
	Admin: 1,
	Caller: 2,
} as const;

export const rolesValuesNumToStr = {
	1: "Admin",
	2: "Caller",
};

export const campaignTypeValues = {
	Bootcamp: "Bootcamp",
	Admission: "Admission",
} as const;

export const campaignStatusValues = {
	Active: "Active",
	Inactive: "Inactive",
} as const;

export const LEAD_UPLOAD_STEPS = [
	"Upload File",
	"Review & Fix",
	"Save to Campaign",
] as const;

export const LEAD_UPLOAD_BATCH_SIZE = 100;

export const STAGES = [
	{ label: "New Leads", statuses: ["New"] },
	{ label: "In Progress", statuses: ["Contacted", "Interested"] },
	{ label: "Qualified", statuses: ["Converted", "Not Interested"] },
] as const;
