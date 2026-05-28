export const rolesValues = {
	Admin: 1,
	User: 2,
};

export const rolesValuesNumToStr = {
	1: "Admin",
	2: "User",
};

export const rolesValuesNumToText = {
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
export const userStatus = {
	Active: 1,
	Inactive: 0,
	Deleted: -1,
};

export const campaignTypes = {
	Custom: -1,
	BootCamp_Calling: 1,
	Admission_calling: 2,
};

export const campaignTypesNumToStr = {
	"-1": "Custom",
	1: "BootCamp Calling",
	2: "Admission Calling",
};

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
	LEAD_GLOBALLY_DELETED: 14,
};

export const activityLogActionsNumToStr = {
	1: "Campaign Created",
	2: "Campaign Updated",
	3: "Campaign Status Changed",
	4: "Campaign Callers Updated",
	5: "Leads Uploaded",
	6: "Lead Updated",
	7: "Lead Deleted",
	8: "Leads Bulk Deleted",
	9: "Caller Assigned",
	10: "Lead Stage Changed",
	11: "Call Log Added",
	12: "Leads Moved",
	13: "Lead Removed From Campaign",
	14: "Lead Globally Deleted",
};

export const leadActivityActions = {
	LEAD_UPLOADED: 1,
	LEAD_UPDATED: 2,
	LEAD_MOVED: 3,
	LEAD_GLOBALLY_DELETED: 4,
};

export const leadActivityActionsNumToStr = {
	1: "Leads Uploaded",
	2: "Lead Updated",
	3: "Lead Moved To Campaign",
	4: "Lead Permanently Deleted",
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
};

export const callingStatusNumToStr = {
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

export const CONNECTED_CALL_STATUSES = [
	callingStatusValues.ConnectedInterested,
	callingStatusValues.ConnectedNotInterested,
	callingStatusValues.ConnectedParentDiscussion,
	callingStatusValues.ConnectedFinancialConcern,
	callingStatusValues.Admitted,
];

export const NOT_CONNECTED_CALL_STATUSES = [
	callingStatusValues.RingingNoAnswer,
	callingStatusValues.SwitchedOff,
	callingStatusValues.WrongNumber,
	callingStatusValues.NotEligible,
];

export const FOLLOW_UP_CALL_STATUSES = [
	callingStatusValues.CallBackLater, // 45
	callingStatusValues.FollowUpScheduled, // 50
	callingStatusNumToStr.ConnectedNeedsFollowUp,
];

export const CHART_HOUR_LABELS = [
	"12 AM",
	"1 AM",
	"2 AM",
	"3 AM",
	"4 AM",
	"5 AM",
	"6 AM",
	"7 AM",
	"8 AM",
	"9 AM",
	"10 AM",
	"11 AM",
	"12 PM",
	"1 PM",
	"2 PM",
	"3 PM",
	"4 PM",
	"5 PM",
	"6 PM",
	"7 PM",
	"8 PM",
	"9 PM",
	"10 PM",
	"11 PM",
];

export const CHART_DAY_LABELS = [
	"",
	"Sun",
	"Mon",
	"Tue",
	"Wed",
	"Thu",
	"Fri",
	"Sat",
];

export const HOT_LEAD_STATUSES = [
	callingStatusValues.ConnectedInterested, // 5
	callingStatusValues.ConnectedParentDiscussion, // 20
	callingStatusValues.ConnectedFinancialConcern, // 25
];

export const WARM_LEAD_STATUSES = [
	callingStatusValues.ConnectedNeedsFollowUp, // 15
];

export const COLD_LEAD_STATUSES = [
	callingStatusValues.RingingNoAnswer, // 30
	callingStatusValues.SwitchedOff, // 35
];

export const ASSIGNMENT_REASONS = [
	"Initial Visit",
	"Revisit",
	"For conducting test",
	"For Certificates distribution",
	"For Conducting Session",
	"Telephonic",
	"Other",
];
