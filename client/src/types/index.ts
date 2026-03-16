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
