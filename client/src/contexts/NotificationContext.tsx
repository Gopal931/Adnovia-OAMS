import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import { Alert, Box, Stack, type AlertColor } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";

interface NotificationState {
	id: number;
	message: string;
	severity: AlertColor;
}

interface NotificationContextType {
	showNotification: (message: string, severity?: AlertColor) => void;
	hideNotification: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useNotification = () => {
	const context = useContext(NotificationContext);

	if (!context) {
		throw new Error(
			"useNotification must be used within a NotificationProvider"
		);
	}

	return context;
};

interface NotificationProviderProps {
	children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
	const [notifications, setNotifications] = useState<NotificationState[]>([]);
	const nextIdRef = useRef(0);
	const timeoutRefs = useRef<Record<number, number>>({});

	const hideNotification = useCallback((id: number) => {
		setNotifications(current =>
			current.filter(notification => notification.id !== id)
		);

		const timeoutId = timeoutRefs.current[id];

		if (timeoutId) {
			window.clearTimeout(timeoutId);
			delete timeoutRefs.current[id];
		}
	}, []);

	const showNotification = useCallback(
		(message: string, severity: AlertColor = "info") => {
			const id = nextIdRef.current++;

			setNotifications(current => [
				...current,
				{
					id,
					message,
					severity,
				},
			]);

			timeoutRefs.current[id] = window.setTimeout(() => {
				hideNotification(id);
			}, 4000);
		},
		[hideNotification]
	);

	useEffect(() => {
		const activeTimeouts = timeoutRefs.current;

		return () => {
			Object.values(activeTimeouts).forEach(timeoutId => {
				window.clearTimeout(timeoutId);
			});
		};
	}, []);

	const value = useMemo(
		() => ({
			showNotification,
			hideNotification,
		}),
		[showNotification, hideNotification]
	);

	const getNotificationIcon = (severity: AlertColor) =>
		severity === "success" ? <CheckCircleIcon /> : <ErrorIcon />;

	return (
		<NotificationContext.Provider value={value}>
			{children}
			<Box
				sx={{
					position: "fixed",
					top: 24,
					right: 24,
					zIndex: theme => theme.zIndex.snackbar,
					width: { xs: "calc(100% - 32px)", sm: 420 },
					maxWidth: "100%",
					pointerEvents: "none",
				}}
			>
				<Stack spacing={1.5}>
					{notifications.map(notification => (
						<Alert
							key={notification.id}
							severity={notification.severity}
							variant="standard"
							onClose={() => hideNotification(notification.id)}
							icon={getNotificationIcon(notification.severity)}
							sx={{
								pointerEvents: "auto",
								boxShadow: 3,
								alignItems: "center",
							}}
						>
							{notification.message}
						</Alert>
					))}
				</Stack>
			</Box>
		</NotificationContext.Provider>
	);
}
