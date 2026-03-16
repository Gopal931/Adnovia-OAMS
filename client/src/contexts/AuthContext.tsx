import {
	createContext,
	useState,
	useContext,
	useEffect,
	useCallback,
	useRef,
} from "react";
import type { ReactNode } from "react";
import { apiClient } from "../config/axios";
import type { AuthContextType, Session } from "../types";
import { useNotification } from "./NotificationContext";

const AuthContext = createContext<AuthContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
};

interface AuthProviderProps {
	children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
	const didRun = useRef(false);
	const [user, setUser] = useState<Session | null>(null);
	const [loading, setLoading] = useState(true);
	const [isUpdatingUser, setIsUpdatingUser] = useState(false);
	const { showNotification } = useNotification();

	const fetchUser = useCallback(
		async (isUpdate = false): Promise<Session | null> => {
			try {
				if (isUpdate) {
					setIsUpdatingUser(true);
				}
				const response =
					await apiClient.get<Session>("/api/auth/session");
				setUser(response.data);
				// Set flag to indicate user has had a session
				localStorage.setItem("hadSession", "true");
				if (response.data.isUnauthorized) {
					setUser(null);
					showNotification(
						"You are not authorized to access this resource.",
						"error"
					);
				}
				return response.data;
			} catch (error) {
				console.log(error);
				setUser(null);
				return null;
			} finally {
				setLoading(false);
				if (isUpdate) {
					setIsUpdatingUser(false);
				}
			}
		},
		[showNotification]
	);

	useEffect(() => {
		if (!didRun.current) {
			didRun.current = true;

			const currentPath = window.location.pathname;
			const isPublicRoute =
				currentPath === "/login" ||
				currentPath === "/forgot-password" ||
				currentPath.startsWith("/reset-password");

			if (isPublicRoute) {
				setLoading(false);
			} else {
				fetchUser();
			}
		}
	}, [fetchUser]);

	const login = async (email: string, password: string): Promise<Session> => {
		try {
			await apiClient.post("/api/auth/login", { email, password });
		} catch (error) {
			console.error("Login error:", error);
			throw error;
		}
		const fetchedUser = await fetchUser();
		// Set flag to indicate user has had a session
		localStorage.setItem("hadSession", "true");
		return fetchedUser as Session;
	};

	const logout = async () => {
		try {
			await apiClient.post("/api/auth/logout");
		} catch (error) {
			console.log("Logout error:", error);
		} finally {
			setUser(null);
		}
	};

	const userStoreClear = useCallback(() => {
		try {
			setUser(null);
			setLoading(false);
			setIsUpdatingUser(false);
			localStorage.removeItem("hadSession");
			localStorage.clear();
			sessionStorage.clear();
			delete apiClient.defaults.headers.common["Authorization"];
		} catch (error) {
			console.error("Error clearing store:", error);
		}
	}, []);

	// Clear stores on session expiry
	useEffect(() => {
		const onSessionExpired = () => {
			userStoreClear();
		};

		window.addEventListener("sessionExpired", onSessionExpired);
		return () => {
			window.removeEventListener("sessionExpired", onSessionExpired);
		};
	}, [userStoreClear]);

	const value: AuthContextType = {
		user,
		loading,
		isUpdatingUser,
		login,
		userStoreClear,
		logout,
		setUser,
		fetchUser,
	};

	return (
		<AuthContext.Provider value={value}>
			{!loading && children}
		</AuthContext.Provider>
	);
}
