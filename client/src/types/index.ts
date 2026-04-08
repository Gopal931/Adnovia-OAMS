export interface Session {
	_id: string;
	email: string;
	firstName: string;
	secondName: string;
	mobile: string;
	role: number;
	createdAt: string;
	status: boolean;
	isUnauthorized?: boolean;
	isSetPassword?: boolean;
}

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
	assignedToCaller: Array<string | CampaignAssignedCaller>;
	leadCount: number;
	bootcampCampaignMetaData?: BootcampCampaignMetaData;
	createdAt: string;
	updatedAt?: string;
}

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
}

export type LeadRow = {
	_id: string;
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
