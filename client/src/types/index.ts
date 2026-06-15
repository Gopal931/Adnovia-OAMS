// import type { AssignmentReason, AssignmentStatus } from "../constants";

export interface Session {
	_id: string;
	email: string;
	firstName: string;
	secondName: string;
	lastName: string;
	mobile: string;
	role: number;
	permissions: (1 | 2 | 3)[];
	createdAt: string;
	status: boolean;
	isUnauthorized?: boolean;
	isSetPassword?: boolean;
}

export type UserForm = {
	firstName: string;
	lastName: string;
	email: string;
	countryCode: string;
	mobile: string;
	// role: number;
};
export interface AuthContextType {
	user: Session | null;
	loading: boolean;
	isUpdatingUser: boolean;
	login: (email: string, password: string) => Promise<Session | null>;
	logout: () => Promise<void>;
	userStoreClear: () => void;
	setUser: (user: Session) => void;
	fetchUser: () => Promise<Session | null>;
}

export interface User {
	_id: string;
	email: string;
	firstName: string;
	lastName?: string;
	role: number;
	countryCode: string;
	mobile: string;
	status: number;
}

export interface CampaignAssignedCaller {
	_id: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	mobile?: string;
	countryCode?: string;
}

export interface BootcampCampaignMetaData {
	dateOfCertification?: string;
}

export interface Campaign {
	_id: string;
	campaignName: string;
	campaignDescription?: string;
	campaignType: string;
	campaignStatus: string;
	assignedToCaller?: (CampaignAssignedCaller | string)[];
	callerCount: number;
	leadCount: number;
	bootcampCampaignMetaData?: BootcampCampaignMetaData;
	createdAt: string;
	updatedAt?: string;
}

export type CampaignForm = {
	campaignName: string;
	campaignDescription: string;
	campaignType: string;
	campaignStatus: string;
	assignedToCaller: string[];
	dateOfCertification: string;
};

export interface Lead {
	_id: string;
	firstName: string;
	middleName?: string;
	lastName?: string;
	sourceOfLead: string;
	city: string;
	class: string;
	stream: string;
	schoolName: string;
	dateOfTest?: string;
	placeOfTest?: string;
	studentMobile: string;
	parentMobile: string;
	whatsappNumber: string;
	contactPerson: string;
	marksObtained?: number;
	leadStatus: number;
	interestedInEngineering?: boolean;
	bootCampAttended?: boolean;
	lastCallDate?: string;
	stage: number;
	remarks?: string[];
	createdAt?: string;
	campaignCount?: number;
}

export type LeadRow = {
	_id: string;
	leadId?: string;
	campaignId?: string;
	firstName?: string;
	middleName?: string;
	lastName?: string;
	leadStatus?: number;
	studentMobile?: string;
	parentMobile?: string;
	whatsappNumber?: string;
	city?: string;
	class?: string;
	stream?: string;
	schoolName?: string;
	sourceOfLead?: string;
	stage?: number;
	contactPerson?: string;
	marksObtained?: number;
	interestedInEngineering?: boolean;
	bootCampAttended?: boolean;
	lastCallDate?: string;
	dateOfTest?: string;
	placeOfTest?: string;
	remarks?: {
		_id?: string;
		message: string;
		stage?: number;
		updatedBy?: {
			_id?: string;
			firstName?: string;
			lastName?: string;
		};
		timestamp?: string;
	}[];
	createdAt?: string;
	assignedCaller?: {
		_id?: string;
		firstName?: string;
		lastName?: string;
	};
};

export type CallerUser = {
	_id?: string;
	firstName?: string;
	lastName?: string;
	email?: string;
};

export type CallerHistoryEntry = {
	_id?: string;
	action: "assigned" | "reassigned" | "removed" | "stage-moved";
	callerFrom?: CallerUser | null;
	callerTo?: CallerUser | null;
	stageFrom?: number;
	stageTo?: number;
	stage?: number;
	assignedBy?: CallerUser | null;
	timestamp?: string;
};

export type LeadForm = {
	firstName: string;
	middleName: string;
	lastName: string;
	leadStatus: string;
	studentMobile: string;
	parentMobile: string;
	whatsappNumber: string;
	city: string;
	class: string;
	stream: string;
	schoolName: string;
	sourceOfLead: string;
	contactPerson: string;
	marksObtained: string;
	dateOfTest: string;
	placeOfTest: string;
	interestedInEngineering: string;
	bootCampAttended: string;
	remarks: string;
};

export type CallDetail = {
	leadName: string;
	campaign: string;
	status: "Connected" | "Not Connected" | "Follow-up";
	actualStatus: number;
	time: string;
};

export type ChartDataPoint = {
	label: string;
	groupValue: number;
	totalCalls: number;
	connected: number;
	notConnected: number;
	followUps: number;
};

export type ChartTotals = {
	total: number;
	connected: number;
	notConnected: number;
	followUps: number;
};

export type RecentLead = {
	_id: string;
	firstName?: string;
	middleName?: string;
	lastName?: string;
	schoolName?: string;
	class?: string;
	leadStatus: number;
	sourceOfLead?: string;
	lastCallDate?: string;
	campaignId?: { _id: string; campaignName: string };
	createdAt: string;
};

export type DashboardData = {
	assignedCampaigns: number;
	totalLeads: number;
	pendingFollowUps: number;
	leadsByStatus: Record<number, number>;
	recentLeads: RecentLead[];
};

export type ChartMode = "today" | "week" | "custom";

export type CustomBarShapeProps = {
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	label?: string;
	index?: number;
};

export type DashboardMode = "today" | "week" | "month" | "custom";

export type EnrichedUser = {
	_id: string;
	name: string;
	email?: string | null;
	mobile?: string | null;
};

export type ChangedField = {
	from: string | null | boolean | number;
	to: string | null | boolean | number;
};

export type ActivityLog = {
	_id: string;
	action: number;
	actionText: string;
	summary: string;
	createdBy: {
		_id: string;
		firstName: string;
		lastName?: string;
		email: string;
		role: number;
	};
	campaignId: string;
	leadIds: string[];
	metadata: Record<string, unknown> | null;
	createdAt: string;
};

export type ActivityLead = {
	_id?: string;
	name: string;
	studentMobile?: string | null;
	parentMobile?: string | null;
	whatsappNumber?: string | null;
	stage?: number | null;
	failedReason?: string;
	isFailed?: boolean;
};

export type ActivityMonth = {
	year: number;
	month: number;
	count: number;
};

export type CallForm = {
	leadStatus: string;
	remarks: string;
	callPickedBy: string;
	feeDiscussion: string;
	scopeOfDegree: string;
	programDetails: string;
	campusLocation: string;
	uspsExplained: string;
	nextAction: string;
	followUpDate: string;
	followUpTime: string;
};

export type LeadInfoForm = {
	firstName: string;
	middleName: string;
	lastName: string;
	studentMobile: string;
	parentMobile: string;
	whatsappNumber: string;
	city: string;
	class: string;
	stream: string;
	schoolName: string;
	sourceOfLead: string;
	contactPerson: string;
	marksObtained: string;
	dateOfTest: string;
	placeOfTest: string;
	interestedInEngineering: string;
	bootCampAttended: string;
};

export type CallLog = {
	_id: string;
	callerId?: CallerUser | null;
	stage?: number | null;
	leadStatusAfterCall: number;
	remarks: string;
	callRecordingUrl?: string | null;
	callDate: string;
	callPickedBy?: string;
	feeDiscussion?: string;
	scopeOfDegree?: string;
	programDetails?: string;
	campusLocation?: string;
	uspsExplained?: string;
	nextAction?: string;
	followUpDate?: string | null;
	followUpTime?: string | null;
};

export type LeadDetail = {
	_id: string;
	firstName?: string;
	middleName?: string;
	lastName?: string;
	leadStatus?: number;
	stage?: number;
	studentMobile?: string;
	parentMobile?: string;
	whatsappNumber?: string;
	city?: string;
	class?: string;
	stream?: string;
	schoolName?: string;
	marksObtained?: number;
	interestedInEngineering?: boolean;
	bootCampAttended?: boolean;
	contactPerson?: string;
	sourceOfLead?: string;
	dateOfTest?: string;
	placeOfTest?: string;
	lastCallDate?: string;
	assignedCaller?: CallerUser | null;
	callLogsCount?: number;
};

export type LeadCampaign = {
	campaignId: string;
	campaignName: string;
	campaignStatus: string;
	leadStage: number;
	addedAt: string;
	sourceType: "new" | "reused" | "moved";
	leadStatus: number;
	assignedCaller: {
		id: string;
		firstName: string;
		lastName: string;
		email: string;
	};
};

export interface TimelineItem {
	_id: string;
	source: "lead" | "campaign";
	action: number;
	actionText: string;
	summary: string;
	createdAt: string;
	createdBy?: {
		_id: string;
		firstName: string;
		lastName?: string;
		email?: string;
		role?: string;
	};
	campaign?: {
		_id: string;
		campaignName: string;
		campaignStatus: string;
		campaignType: string;
	} | null;
	metadata?: Record<string, unknown>;
}

export interface LeadInfo {
	_id: string;
	firstName: string;
	lastName?: string;
	studentMobile?: string;
	parentMobile?: string;
	whatsappNumber?: string;
}

export interface UserOption {
	_id: string;
	firstName: string;
	lastName?: string;
	email?: string;
}

export interface StagePipelineItem {
	stage: number;
	leads: number;
}

export interface TopCaller {
	rank: number;
	callerId: string;
	name: string;
	totalCalls: number;
	converted: number;
	conversionRate: number;
}

export interface LeadSource {
	source: string;
	count: number;
}

export interface ActivityDataPoint {
	label: string;
	groupValue: number;
	connected: number;
	notConnected: number;
	followUps: number;
}

export interface AdminDashData {
	totalLeads: number;
	admitted: number;
	conversionRate: number;
	activeCampaigns: number;
	callerCount: number;
	hot: number;
	warm: number;
	cold: number;
	stagePipeline: StagePipelineItem[];
	leadsByStatus: Record<number, number>;
	recentLeads: RecentLead[];
	topCallers: TopCaller[];
	leadSources: LeadSource[];
	campaigns: Campaign[];
}

export interface GrowthDataPoint {
	label: string;
	value: number;
}

export interface LeadCardProps {
	name: string;
	email?: string | null;
	studentMobile?: string | null;
	parentMobile?: string | null;
	whatsappNumber?: string | null;
	stage?: number | null;
	failedReason?: string;
	isFailed?: boolean;
	size?: "small" | "medium";
}

export interface UploadSummaryBarProps {
	totalSaved: number;
	totalFailed: number;
	activeLeadType: "saved" | "failed" | null;
	setActiveLeadType: React.Dispatch<
		React.SetStateAction<"saved" | "failed" | null>
	>;
}

//Campaign Reports
export type CampaignType = "Bootcamp" | "Admission";

export type FilterType = "All" | CampaignType;

export interface ApiCampaign {
	_id: string;
	campaignName: string;
	campaignType: CampaignType;
	campaignStatus: "Active" | "Inactive";
	leadCount: number;
}

export interface CampaignOption {
	_id: string;
	campaignName: string;
	campaignType: FilterType;
}

export interface CallerInfo {
	_id: string;
	firstName: string;
	lastName: string;
}

export interface SummaryStats {
	totalLeads: number;
	dialled: number;
	connected: number;
	interested: number;
	hot: number;
	warm: number;
	admitted: number;
	hasBootcamp: boolean;
	hasAdmission: boolean;
}

export interface BootcampMemberRow {
	callerId: string;
	caller: CallerInfo;
	dialled: number;
	connected: number;
	interested: number;
	notInterested: number;
}

export interface AdmissionMemberRow {
	callerId: string;
	caller: CallerInfo;
	dialled: number;
	connected: number;
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
}

export interface PaginatedRows<T> {
	rows: T[];
	total: number;
	page: number;
	pages: number;
}

export interface MemberPerfData {
	bootcamp: PaginatedRows<BootcampMemberRow>;
	admission: PaginatedRows<AdmissionMemberRow>;
}

export interface BootcampOverall {
	totalLeads: number;
	dialled: number;
	connected: number;
	interested: number;
	notInterested: number;
}

export interface AdmissionOverall {
	totalLeads: number;
	dialled: number;
	connected: number;
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
	admitted: number;
}

export interface OverallData {
	bootcamp: BootcampOverall | null;
	admission: AdmissionOverall | null;
}

export interface LeadStatusData {
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
	wrongNumber: number;
	notDialled: number;
}

export interface LeadStatusItem {
	label: string;
	count: number;
	color: string;
	bgColor: string;
}
export interface StatusBreakdown {
	code: number;
	label: string;
	count: number;
}
export interface IntentGroup {
	count: number;
	percentage: number;
	statuses: StatusBreakdown[];
}
export interface TopPerformer {
	_id: string;
	calls: number;
	connected: number;
	notConnected: number;
	connectRate: number;
	caller: { firstName?: string; lastName?: string; email?: string };
}
export interface StageData {
	stage: number;
	label: string;
	description: string;
	count: number;
	percentage: number;
}
export interface CampaignInfo {
	_id: string;
	campaignName: string;
	campaignDescription: string;
	campaignType: string;
	campaignStatus: string;
	createdAt: string;
	leadCount: number;
	assignedCallerCount?: number;
	assignedLeadCount?: number;
	bootcampCampaignMetaData?: { dateOfCertification?: string };
}

export interface AdminStats {
	campaign: CampaignInfo;
	callStats: {
		totalCalls: number;
		connected: number;
		notConnected: number;
		connectRate: number;
	};
	topPerformers: TopPerformer[];
	leadIntentBreakdown: {
		hot: IntentGroup;
		warm: IntentGroup;
		cold: IntentGroup;
	};
	leadsByStage: StageData[];
}

export interface IntentCardProps {
	title: string;
	subtitle: string;
	count: number;
	percentage: number;
	statuses: StatusBreakdown[];
	color: string;
	bgColor: string;
	iconBg: string;
	icon: React.ReactNode;
}

export interface CallerStats {
	campaign: CampaignInfo;
	newLeads: number;
	contactedLeads: number;
	followUpPending: number;
	notConnectedLeads: number;
}
export interface StatCardProps {
	icon: React.ReactNode;
	value: number;
	label: string;
	subLabel: string;
	bgColor: string;
	iconBg: string;
	iconColor: string;
}
export type CampaignStats = AdminStats | CallerStats;
export type OutreachAssignment = {
	_id: string;
	centerName: string;
	city: string;
	locationType: string;
	reason: string;
	address: string;
	date: string;
	status: "pending" | "completed" | "cancelled";
	executive_details: { _id: string; firstName: string; lastName: string };
	reviewedBy: {
		_id: string;
		firstName: string;
		lastName: string;
		email: string;
	} | null;
	members: memberRef[];
};
export interface memberRef {
	_id: string;
	firstName: string;
	lastName: string;
	email?: string;
	mobile?: string;
}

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

export interface OutreachForm {
	locationType: string;
	centerName: string;
	city: string;
	address: string;
	reviewer: memberRef | null;
	reason: AssignmentReason | "";
	date: string;
	executive: memberRef | null;
	members: memberRef[];
}
export const defaultForm: OutreachForm = {
	locationType: "",
	centerName: "",
	city: "",
	address: "",
	reviewer: null,
	reason: "",
	date: "",
	executive: null,
	members: [],
};

export interface LocationResult {
	_id: string;
	name: string;
	city: string;
	locationType: "institute" | "shop";
	board?: string;
	ownershipType?: string;
	contactDetails?: Array<{ name?: string; email?: string; phone?: string }>;
	studentsCount?: {
		plus2?: number;
		nonMedical?: number;
		commerce?: number;
		arts?: number;
	};
	pointOfContact?: string;
	shopContact?: { name?: string; email?: string; phone?: string };
	activityType?: string;
}

export interface InstituteVisitFormData {
	date: string;
	locationId: string;
	locationName: string;
	city: string;
	board: string;
	ownershipType: string;
	contactPersonName: string;
	contactPersonEmail: string;
	contactPersonPhone: string;
	studentsPlus2: string;
	studentsNonMed: string;
	studentsCommerce: string;
	studentsArts: string;
	followUpDate: string;
	travelKm: string;
	reasonForVisit: string;
	outcome: string;
	travelDetails: string;
	remarks: string;
}

export interface ShopVisitFormData {
	date: string;
	locationId: string;
	locationName: string;
	city: string;
	pointOfContact: string;
	contactName: string;
	contactEmail: string;
	contactPhone: string;
	activityType: string;
	followUpDate: string;
	travelKm: string;
	reasonForVisit: string;
	outcome: string;
	travelDetails: string;
	remarks: string;
}

// ── Create-location mini forms ─────────────────────────────────────────────
export interface NewInstituteForm {
	name: string;
	city: string;
	address: string;
	board: string;
	ownershipType: string;
	contactName: string;
	contactEmail: string;
	contactPhone: string;
}

export interface NewShopForm {
	name: string;
	city: string;
	address: string;
	pointOfContact: string;
	contactName: string;
	contactEmail: string;
	contactPhone: string;
	activityType: string;
}

export const EMPTY_INSTITUTE_FORM: InstituteVisitFormData = {
	date: new Date().toISOString().split("T")[0],
	locationId: "",
	locationName: "",
	city: "",
	board: "",
	ownershipType: "",
	contactPersonName: "",
	contactPersonEmail: "",
	contactPersonPhone: "",
	studentsPlus2: "0",
	studentsNonMed: "0",
	studentsCommerce: "0",
	studentsArts: "0",
	followUpDate: "",
	travelKm: "",
	reasonForVisit: "Initial Visit",
	outcome: "Ready for presentation",
	travelDetails: "",
	remarks: "",
};

export const EMPTY_SHOP_FORM: ShopVisitFormData = {
	date: new Date().toISOString().split("T")[0],
	locationId: "",
	locationName: "",
	city: "",
	pointOfContact: "",
	contactName: "",
	contactEmail: "",
	contactPhone: "",
	activityType: "",
	followUpDate: "",
	travelKm: "",
	reasonForVisit: "Initial Visit",
	outcome: "Ready for presentation",
	travelDetails: "",
	remarks: "",
};

export const EMPTY_NEW_INSTITUTE: NewInstituteForm = {
	name: "",
	city: "",
	address: "",
	board: "",
	ownershipType: "",
	contactName: "",
	contactEmail: "",
	contactPhone: "",
};

export const EMPTY_NEW_SHOP: NewShopForm = {
	name: "",
	city: "",
	address: "",
	pointOfContact: "",
	contactName: "",
	contactEmail: "",
	contactPhone: "",
	activityType: "",
};

export const OUTCOMES = [
	"Revisit required",
	"Ready for presentation",
	"Ready for Test",
	"Test conducted",
	"Certificates distributed",
	"Campus Visit Scheduled",
	"Test Scheduled",
	"Drop",
	"Will Share Data",
	"Session Conducted",
	"Ready for flex",
	"Gift Distributed",
	"Ready for AA",
	"Registered as AA",
	"Data shared",
	"Others",
];
export interface Assignment {
	_id: string;
	location: {
		_id: string;
		name: string;
		city: string;
		locationType: string;
	};
	reviewedBy: {
		_id: string;
		firstName: string;
		lastName: string;
	};
	reason: string;
	date: string;
	status: "pending" | "completed" | "cancelled";
	memberCount: number;
}

export interface Member {
	_id: string;
	firstName: string;
	lastName: string;
	email: string;
	mobile?: string;
}

export const statusColors: Record<
	string,
	"warning" | "success" | "error" | "default"
> = {
	pending: "warning",
	completed: "success",
	cancelled: "error",
};
