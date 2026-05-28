export const roleValues = {
	Admin: 1,
	User: 2,
} as const;

export const rolesValuesNumToStr = {
	1: "Admin",
	2: "User",
};
export const permissionValues = {
	Caller: 1,
	OE: 2,
	Reviewer: 3,
};

export const permissionValuesNumToStr = {
	1: "Caller",
	2: "OE",
	3: "Reviewer",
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

export const activityLogActions = {
	CAMPAIGN_CREATED: 1,
	CAMPAIGN_UPDATED: 2,
	CAMPAIGN_STATUS_CHANGED: 3,
	CAMPAIGN_CALLERS_UPDATED: 4,
	LEAD_BATCH_UPLOADED: 5,
	LEAD_UPDATED: 6,
	LEAD_DELETED: 7,
	LEAD_BULK_DELETED: 8,
	LEAD_CALLER_ASSIGNED: 9,
	LEAD_STAGE_CHANGED: 10,
	CALL_LOG_ADDED: 11,
	LEAD_MOVED: 12,
	LEAD_REMOVED_FROM_CAMPAIGN: 13,
} as const;

export const leadActivityActions = {
	LEAD_UPLOADED: 1,
	LEAD_UPDATED: 2,
	LEAD_MOVED: 3,
	LEAD_GLOBALLY_DELETED: 4,
};

export const callingStatusValues = {
	New: 0,
	ConnectedInterested: 5,
	ConnectedNotInterested: 10,
	ConnectedNeedsFollowUp: 15,
	ConnectedParentDiscussion: 20,
	ConnectedFinancialConcern: 25,
	RingingNoAnswer: 30,
	SwitchedOff: 35,
	WrongNumber: 40,
	CallBackLater: 45,
	FollowUpScheduled: 50,
	Admitted: 55,
	NotEligible: 60,
} as const;

export const callingStatusNumToStr: Record<number, string> = {
	0: "New",
	5: "Connected - Interested",
	10: "Connected - Not Interested",
	15: "Connected - Needs Follow-up",
	20: "Connected - Parent Discussion Required",
	25: "Connected - Financial Concern",
	30: "Ringing - No Answer",
	35: "Switched Off / Out of Coverage",
	40: "Wrong Number",
	45: "Call Back Later",
	50: "Follow-up Scheduled",
	55: "Admitted",
	60: "Not Eligible",
};

export const TOPBAR_HEIGHT = 81;

export const MONTH_NAMES = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

export const FIELD_LABELS: Record<string, string> = {
	firstName: "First Name",
	middleName: "Middle Name",
	lastName: "Last Name",
	leadStatus: "Lead Status",
	studentMobile: "Student Mobile",
	parentMobile: "Parent Mobile",
	whatsappNumber: "WhatsApp",
	city: "City",
	class: "Class",
	stream: "Stream",
	schoolName: "School Name",
	sourceOfLead: "Source of Lead",
	assignedCaller: "Assigned Caller",
	remarks: "Remark",
	campaignName: "Campaign Name",
	campaignDescription: "Description",
	campaignType: "Campaign Type",
	campaignStatus: "Campaign Status",
	dateOfCertification: "Certification Date",
};

export const STATUS_CONNECTED = [
	"5",
	"10",
	"15",
	"20",
	"25",
	"45",
	"50",
	"55",
	"60",
];
export const STATUS_INTERESTED = ["5", "15", "20", "25", "55"];
export const STATUS_FOLLOWUP_SCHEDULED = "50";

export const LEAD_STATUS_COLORS: Record<number, string> = {
	0: "#1976d2",
	5: "#388e3c",
	10: "#d32f2f",
	15: "#f57c00",
	20: "#0288d1",
	25: "#7b1fa2",
	30: "#9e9e9e",
	35: "#616161",
	40: "#ef5350",
	45: "#ff9800",
	50: "#ffc107",
	55: "#43a047",
	60: "#e53935",
};

export const STAGE_COLORS = ["#1976d2", "#f57c00", "#388e3c"];

export const OUTREACH_REASONS = [
	"Initial Visit",
	"Revisit",
	"For conducting test",
	"For Certificates distribution",
	"For Conducting Session",
	"Telephonic",
	"Other",
] as const;

export type AssignmentReason = (typeof OUTREACH_REASONS)[number];

export type AssignmentStatus = "pending" | "completed" | "cancelled";

export const OUTREACH_STAT_CONFIG: {
	label: AssignmentStatus;
	color: string;
	darkColor: string;
}[] = [
	{ label: "pending", color: STAGE_COLORS[0], darkColor: "#1565c0" },
	{ label: "completed", color: STAGE_COLORS[2], darkColor: "#2e7d32" },
	{ label: "cancelled", color: STAGE_COLORS[1], darkColor: "#e65100" },
];
