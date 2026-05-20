import { isAxiosError } from "axios";
export const leadStatusColor = (
	status: number
): "default" | "info" | "success" | "warning" | "error" | "primary" => {
	switch (status) {
		case 5:
			return "success";
		case 10:
			return "error";
		case 15:
			return "warning";
		case 20:
			return "warning";
		case 25:
			return "warning";
		case 30:
			return "default";
		case 35:
			return "default";
		case 40:
			return "error";
		case 45:
			return "info";
		case 50:
			return "info";
		case 55:
			return "success";
		case 60:
			return "error";
		default:
			return "default";
	}
};

export const getErrorMessage = (error: unknown) => {
	if (isAxiosError(error)) {
		return (
			error.response?.data?.message ||
			error.response?.data?.error ||
			error.message ||
			"Something went wrong"
		);
	}
	return "Something went wrong";
};

export const stageLabel = (stage?: number) => {
	switch (stage) {
		case 1:
			return "Stage 1";
		case 2:
			return "Stage 2";
		case 3:
			return "Stage 3";
		default:
			return "-";
	}
};

export const formatDate = (value?: string) => {
	if (!value) return "N/A";
	const date = new Date(value);
	if (isNaN(date.getTime())) return "N/A";
	return new Intl.DateTimeFormat("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
};

export const formatDateTime = (date?: string | Date): string => {
	if (!date) return "-";
	const d = new Date(date);
	if (isNaN(d.getTime())) return "-";
	const dateStr = d.toISOString().split("T")[0];
	const datePart = formatDate(dateStr);
	const timePart = d.toLocaleTimeString("en-IN", {
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
	return `${datePart}, ${timePart}`;
};

export const formatTime12h = (time?: string | null): string => {
	if (!time) return "";
	const [hourStr, minuteStr] = time.split(":");
	let hour = Number(hourStr);
	const minute = minuteStr ?? "00";
	const ampm = hour >= 12 ? "PM" : "AM";
	hour = hour % 12 || 12;
	return `${hour}:${minute} ${ampm}`;
};

export const getTodayDate = new Date().toISOString().split("T")[0];
