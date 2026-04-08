export const rolesValues = {
	Admin: 1,
	Caller: 2,
};

export const rolesValuesNumToStr = {
	1: "Admin",
	2: "Caller",
};

export const rolesValuesNumToText = {
	1: "Admin",
	2: "Caller",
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
