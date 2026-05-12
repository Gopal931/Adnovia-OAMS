import { useCallback, useEffect, useState } from "react";
import {
	Box,
	Card,
	CardContent,
	Chip,
	CircularProgress,
	Grid,
	MenuItem,
	Select,
	Stack,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	TextField,
	Typography,
	Dialog,
	DialogContent,
	DialogTitle,
	IconButton,
	Tooltip as MuiTooltip,
} from "@mui/material";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import TrendingUpOutlinedIcon from "@mui/icons-material/TrendingUpOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import LocalFireDepartmentOutlinedIcon from "@mui/icons-material/LocalFireDepartmentOutlined";
import DeviceThermostatOutlinedIcon from "@mui/icons-material/DeviceThermostatOutlined";
import AcUnitOutlinedIcon from "@mui/icons-material/AcUnitOutlined";
import {
	BarChart,
	Bar,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip as ChartTooltip,
	Legend,
	ResponsiveContainer,
	PieChart,
	Pie,
	AreaChart,
	Area,
} from "recharts";
import { useTheme } from "@mui/material/styles";
import apiClient from "../../config/axios";
import { callingStatusNumToStr } from "../../constants/index";
import { leadStatusColor } from "../common/index";
import FullScreenLoader from "../FullScreenLoader";
import CloseIcon from "@mui/icons-material/Close";
import { useNotification } from "../../contexts/NotificationContext";
import { getErrorMessage } from "../common/index";
import { fallbackImage } from "../../utils";
import { Avatar } from "@mui/material";
import type {
	DashboardMode,
	StagePipelineItem,
	RecentLead,
	AdminDashData,
	CallDetail,
	ActivityDataPoint,
	GrowthDataPoint,
} from "../../types/index";
import { LEAD_STATUS_COLORS, STAGE_COLORS } from "../../constants/index";

const getEmptyDashData = (
	previousData: AdminDashData | null
): AdminDashData => ({
	totalLeads: 0,
	admitted: 0,
	conversionRate: 0,
	activeCampaigns: 0,
	callerCount: 0,
	hot: 0,
	warm: 0,
	cold: 0,
	stagePipeline: [
		{ stage: 1, leads: 0 },
		{ stage: 2, leads: 0 },
		{ stage: 3, leads: 0 },
	],
	leadsByStatus: {},
	recentLeads: previousData?.recentLeads ?? [],
	topCallers: [],
	leadSources: [],
	campaigns: [],
});

const EMPTY_STAGE_PIPELINE: StagePipelineItem[] = [
	{ stage: 1, leads: 0 },
	{ stage: 2, leads: 0 },
	{ stage: 3, leads: 0 },
];

const modeLabel: Record<DashboardMode, string> = {
	today: "Today",
	week: "This Week",
	month: "This Month",
	custom: "Custom Range",
};

const getLeadName = (lead: RecentLead) =>
	[lead.firstName, lead.middleName, lead.lastName]
		.filter(Boolean)
		.join(" ") || "—";

const CustomTooltip = ({
	active,
	payload,
	label,
}: {
	active?: boolean;
	payload?: { value: number; name: string; color: string }[];
	label?: string;
}) => {
	if (!active || !payload?.length) return null;
	return (
		<Box
			sx={{
				bgcolor: "background.paper",
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 2,
				p: 1.5,
				boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
				minWidth: 160,
			}}
		>
			<Typography variant="body2" fontWeight={600} mb={0.5}>
				{label}
			</Typography>
			{payload.map(p => (
				<Typography
					key={p.name}
					variant="caption"
					display="block"
					sx={{ color: p.color, fontWeight: 500 }}
				>
					{p.name === "connected"
						? "Connected"
						: p.name === "notConnected"
							? "Not Connected"
							: "Follow-ups"}
					: {p.value}
				</Typography>
			))}
		</Box>
	);
};

const StatCard = ({
	title,
	value,
	icon: Icon,
	iconBg,
	iconColor,
	loading,
}: {
	title: string;
	value: string | number;
	icon: React.ElementType;
	iconBg: string;
	iconColor: string;
	loading: boolean;
}) => (
	<Card>
		<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
			<Box
				sx={{
					display: "flex",
					alignItems: "flex-start",
					justifyContent: "space-between",
				}}
			>
				<Box>
					<Typography
						variant="body2"
						color="text.secondary"
						fontWeight={500}
					>
						{title}
					</Typography>
					{loading ? (
						<CircularProgress size={20} sx={{ mt: 0.75 }} />
					) : (
						<Typography
							variant="h5"
							fontWeight={700}
							sx={{ mt: 0.5 }}
						>
							{value}
						</Typography>
					)}
				</Box>
				<Box
					sx={{
						width: 42,
						height: 42,
						borderRadius: 1.5,
						bgcolor: iconBg,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						flexShrink: 0,
					}}
				>
					<Icon style={{ width: 22, height: 22, color: iconColor }} />
				</Box>
			</Box>
		</CardContent>
	</Card>
);

const ModeSegment = ({
	mode,
	activeMode,
	onClick,
}: {
	mode: DashboardMode;
	activeMode: DashboardMode;
	onClick: () => void;
}) => (
	<Box
		onClick={onClick}
		sx={{
			px: { xs: 1.25, sm: 2 },
			py: { xs: 0.5, sm: 0.75 },
			borderRadius: 1.5,
			cursor: "pointer",
			fontSize: { xs: 11, sm: 13 },
			fontWeight: 600,
			whiteSpace: "nowrap",
			transition: "all 0.15s ease",
			display: "flex",
			alignItems: "center",
			justifyContent: "center",
			flex: { xs: 1, sm: "initial" },
			gap: 0.5,
			bgcolor: activeMode === mode ? "primary.main" : "transparent",
			color: activeMode === mode ? "#fff" : "text.secondary",
			boxShadow:
				activeMode === mode ? "0 1px 3px rgba(0,0,0,0.2)" : "none",
			userSelect: "none",
			"&:hover": {
				bgcolor:
					activeMode === mode ? "primary.main" : "action.selected",
				color: activeMode === mode ? "#fff" : "text.primary",
			},
		}}
	>
		{mode === "custom" && (
			<CalendarTodayOutlinedIcon sx={{ fontSize: { xs: 12, sm: 13 } }} />
		)}
		{mode === "today"
			? "Today"
			: mode === "week"
				? "Week"
				: mode === "month"
					? "Month"
					: "Custom"}
	</Box>
);

const AdminDashboard = () => {
	const theme = useTheme();
	const [dashData, setDashData] = useState<AdminDashData | null>(null);
	const [dashLoading, setDashLoading] = useState(true);

	const [mode, setMode] = useState<DashboardMode>("today");
	const [customFrom, setCustomFrom] = useState("");
	const [customTo, setCustomTo] = useState("");

	const [activityData, setActivityData] = useState<ActivityDataPoint[]>([]);
	const [growthData, setGrowthData] = useState<GrowthDataPoint[]>([]);
	const [chartLoading, setChartLoading] = useState(true);

	const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
	const [stagePipeline, setStagePipeline] = useState<StagePipelineItem[]>([]);
	const [pipelineLoading, setPipelineLoading] = useState(false);
	const [modalData, setModalData] = useState<{
		label: string;
		groupValue: number;
		details: CallDetail[];
		page: number;
		totalPages: number;
		total: number;
	} | null>(null);

	const [modalLoading, setModalLoading] = useState(false);
	const { showNotification } = useNotification();
	const customRangeReady = mode !== "custom" || (customFrom && customTo);

	const todayDate = new Date().toISOString().split("T")[0];

	const fetchModalDetails = useCallback(
		async (groupValue: number, label: string, page: number) => {
			setModalLoading(true);
			try {
				const params: Record<string, string | number> = {
					mode,
					groupValue,
					page,
					limit: 10,
				};
				if (mode === "custom") {
					params.from = customFrom;
					params.to = customTo;
				}
				const res = await apiClient.get(
					"/api/dashboard/admin-dashboard/activity-chart/details",
					{ params }
				);
				const { details, total, totalPages } = res.data.data;
				setModalData(prev => ({
					label,
					groupValue,
					details:
						page === 1
							? details
							: [...(prev?.details ?? []), ...details],
					page,
					totalPages,
					total,
					loading: false,
				}));
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setModalLoading(false);
			}
		},
		[mode, customFrom, customTo, showNotification]
	);

	const handleBarClick = useCallback(
		(data: { activeLabel?: string | number }) => {
			if (!data?.activeLabel) return;
			const pt = activityData.find(c => c.label === data.activeLabel);
			if (!pt) return;
			setModalData({
				label: pt.label,
				groupValue: pt.groupValue,
				details: [],
				page: 1,
				totalPages: 1,
				total: 0,
			});
			fetchModalDetails(pt.groupValue, pt.label, 1);
		},
		[activityData, fetchModalDetails]
	);
	const handleCloseModal = () => {
		setModalData(null);
	};

	const fetchDashboard = useCallback(
		async (mode: DashboardMode, from?: string, to?: string) => {
			if (mode === "custom" && (!from || !to)) {
				setDashData(prev => getEmptyDashData(prev));
				setStagePipeline(EMPTY_STAGE_PIPELINE);
				setDashLoading(false);
				return;
			}

			setDashLoading(true);
			try {
				const params: Record<string, string> = { mode: mode };
				if (mode === "custom" && from && to) {
					params.from = from;
					params.to = to;
				}
				const res = await apiClient.get(
					"/api/dashboard/admin-dashboard",
					{ params }
				);
				const data: AdminDashData = res.data.data;
				setDashData(data);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
				setDashData(null);
				setStagePipeline([]);
			} finally {
				setDashLoading(false);
			}
		},
		[showNotification]
	);

	useEffect(() => {
		if (mode !== "custom") fetchDashboard(mode);
	}, [mode, fetchDashboard]);

	useEffect(() => {
		if (mode === "custom" && customFrom && customTo) {
			if (new Date(customFrom) > new Date(customTo)) {
				showNotification(
					"'From' date cannot be after 'To' date.",
					"error"
				);
				return;
			}
			fetchDashboard("custom", customFrom, customTo);
		}
	}, [mode, customFrom, customTo, fetchDashboard]);

	const fetchActivity = useCallback(
		async (m: DashboardMode, from?: string, to?: string) => {
			if (m === "custom" && (!from || !to)) {
				setActivityData([]);
				setGrowthData([]);
				setChartLoading(false);
				return;
			}

			setChartLoading(true);
			try {
				const params: Record<string, string> = { mode: m };
				if (m === "custom" && from && to) {
					params.from = from;
					params.to = to;
				}
				const res = await apiClient.get(
					"/api/dashboard/admin-dashboard/activity-chart",
					{ params }
				);
				setActivityData(res.data.data.activityData ?? []);
				setGrowthData(res.data.data.growthData ?? []);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
				setActivityData([]);
				setGrowthData([]);
			} finally {
				setChartLoading(false);
			}
		},
		[showNotification]
	);

	useEffect(() => {
		if (mode !== "custom") fetchActivity(mode);
	}, [mode, fetchActivity]);

	useEffect(() => {
		if (mode === "custom" && customFrom && customTo) {
			if (new Date(customFrom) > new Date(customTo)) return;
			fetchActivity("custom", customFrom, customTo);
		}
	}, [mode, customFrom, customTo, fetchActivity]);

	useEffect(() => {
		if (customRangeReady) return;
		setDashData(prev => getEmptyDashData(prev));
		setStagePipeline(EMPTY_STAGE_PIPELINE);
		setSelectedCampaignId("");
		setActivityData([]);
		setGrowthData([]);
		setDashLoading(false);
		setChartLoading(false);
		setPipelineLoading(false);
	}, [customRangeReady]);

	const fetchStagePipeline = useCallback(
		async (campaignId: string) => {
			if (mode === "custom" && (!customFrom || !customTo)) {
				setStagePipeline(EMPTY_STAGE_PIPELINE);
				setPipelineLoading(false);
				return;
			}

			setPipelineLoading(true);
			try {
				const params: Record<string, string> = {
					mode,
					pipeline: "true",
				};
				if (campaignId) params.campaignId = campaignId;
				if (mode === "custom" && customFrom && customTo) {
					params.from = customFrom;
					params.to = customTo;
				}
				const res = await apiClient.get(
					"/api/dashboard/admin-dashboard",
					{ params }
				);
				setStagePipeline(res.data.data.stagePipeline);
			} catch (error) {
				console.error("fetchStagePipeline error:", error);
			} finally {
				setPipelineLoading(false);
			}
		},
		[mode, customFrom, customTo]
	);

	useEffect(() => {
		fetchStagePipeline(selectedCampaignId);
	}, [selectedCampaignId, fetchStagePipeline]);

	const totalPipeline = stagePipeline.reduce((s, i) => s + i.leads, 0);

	const leadStatusChartData = Object.entries(dashData?.leadsByStatus ?? {})
		.map(([statusNum, count]) => ({
			name:
				callingStatusNumToStr[Number(statusNum)] ??
				`Status ${statusNum}`,
			value: count,
			color: LEAD_STATUS_COLORS[Number(statusNum)],
			fill: LEAD_STATUS_COLORS[Number(statusNum)],
		}))
		.filter(item => item.value > 0);

	const leadSourcesData = (dashData?.leadSources ?? []).map(s => ({
		source: s.source,
		leads: s.count,
	}));

	const recentLeadsRows = (dashData?.recentLeads ?? []).map(lead => ({
		_id: lead._id,
		name: getLeadName(lead),
		school: lead.schoolName,
		class: lead.class,
		source: lead.sourceOfLead,
		leadStatus: lead.leadStatus,
		statusLabel: callingStatusNumToStr[lead.leadStatus] ?? "—",
		statusColor: leadStatusColor(lead.leadStatus),
	}));
	const totalLeadStatus = leadStatusChartData.reduce(
		(sum, item) => sum + item.value,
		0
	);
	if (dashLoading && dashData === null) return <FullScreenLoader />;

	return (
		<Box sx={{ p: 1 }}>
			<Box
				sx={{
					display: "flex",
					alignItems: { xs: "flex-start", sm: "center" },
					justifyContent: "space-between",
					flexDirection: { xs: "column", sm: "row" },
					gap: 1.5,
					mb: 3,
				}}
			>
				<Box>
					<Typography variant="body2" color="text.secondary">
						Welcome back, Admin. Showing data for{" "}
						<Box
							component="span"
							fontWeight={700}
							color="text.primary"
						>
							{modeLabel[mode]}
						</Box>
					</Typography>
				</Box>
				<Box
					sx={{
						display: "flex",
						flexDirection: "column",
						alignItems: { xs: "stretch", sm: "flex-end" },
						width: { xs: "100%", sm: "auto" },
						gap: 1,
						flexShrink: 0,
					}}
				>
					<Box
						sx={{
							display: "flex",
							bgcolor: "action.hover",
							borderRadius: 2,
							p: 0.5,
							gap: 0.5,
							overflowX: "auto",
							"&::-webkit-scrollbar": { display: "none" },
							scrollbarWidth: "none",
						}}
					>
						{(
							[
								"today",
								"week",
								"month",
								"custom",
							] as DashboardMode[]
						).map(m => (
							<ModeSegment
								key={m}
								mode={m}
								activeMode={mode}
								onClick={() => setMode(m)}
							/>
						))}
					</Box>

					{mode === "custom" && (
						<Stack
							direction="row"
							spacing={1}
							alignItems="center"
							justifyContent={{
								xs: "space-between",
								sm: "flex-end",
							}}
						>
							<TextField
								type="date"
								size="small"
								value={customFrom}
								onChange={e => setCustomFrom(e.target.value)}
								slotProps={{
									inputLabel: { shrink: true },
									htmlInput: { max: customTo || todayDate },
								}}
								sx={{ width: { xs: "100%", sm: 145 } }}
							/>
							<Typography variant="body2" color="text.secondary">
								To
							</Typography>
							<TextField
								type="date"
								size="small"
								value={customTo}
								onChange={e => setCustomTo(e.target.value)}
								slotProps={{
									inputLabel: { shrink: true },
									htmlInput: {
										min: customFrom,
										max: todayDate,
									},
								}}
								sx={{ width: { xs: "100%", sm: 145 } }}
							/>
						</Stack>
					)}
				</Box>
			</Box>

			{!customRangeReady ? (
				<Stack
					alignItems="center"
					justifyContent="center"
					sx={{ minHeight: "55vh" }}
					spacing={1}
				>
					<Box
						sx={{
							width: 64,
							height: 64,
							borderRadius: "50%",
							bgcolor: "rgba(25, 118, 210, 0.1)",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							mb: 1,
						}}
					>
						<CalendarTodayOutlinedIcon
							sx={{ fontSize: 32, color: "primary.main" }}
						/>
					</Box>
					<Typography variant="h6" fontWeight={700}>
						Select a Date Range
					</Typography>
					<Typography variant="body2" color="text.secondary">
						Please select both From and To dates to view your Costom
						range Dashboard
					</Typography>
				</Stack>
			) : (
				<>
					<Grid container spacing={2} sx={{ mb: 3 }}>
						<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
							<StatCard
								title="Total Leads"
								value={dashData?.totalLeads ?? 0}
								icon={PeopleAltOutlinedIcon}
								iconBg="rgba(25, 118, 210, 0.1)"
								iconColor={theme.palette.primary.main}
								loading={dashLoading}
							/>
						</Grid>
						<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
							<StatCard
								title="Admitted"
								value={dashData?.admitted ?? 0}
								icon={SchoolOutlinedIcon}
								iconBg="rgba(56, 142, 60, 0.1)"
								iconColor={theme.palette.success.main}
								loading={dashLoading}
							/>
						</Grid>
						<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
							<StatCard
								title="Conversion Rate (Admitted)"
								value={`${dashData?.conversionRate ?? 0}%`}
								icon={TrendingUpOutlinedIcon}
								iconBg="rgba(25, 118, 210, 0.08)"
								iconColor={theme.palette.primary.main}
								loading={dashLoading}
							/>
						</Grid>
						<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
							<StatCard
								title="Active Campaigns"
								value={dashData?.activeCampaigns ?? 0}
								icon={PhoneOutlinedIcon}
								iconBg="rgba(237, 108, 2, 0.1)"
								iconColor={theme.palette.warning.main}
								loading={dashLoading}
							/>
						</Grid>
					</Grid>

					<Grid container spacing={2} sx={{ mb: 3 }}>
						<Grid size={{ xs: 12, lg: 5 }}>
							<Card sx={{ height: "100%" }}>
								<CardContent
									sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
										mb={2}
									>
										Lead Temperature
									</Typography>
									<Grid container spacing={1.5}>
										<Grid size={4}>
											<Box
												sx={{
													border: "1px solid",
													borderColor: "divider",
													borderLeft: "3px solid",
													borderLeftColor:
														"error.main",
													borderRadius: 1.5,
													p: 1.5,
													textAlign: "center",
												}}
											>
												<LocalFireDepartmentOutlinedIcon
													sx={{
														color: "error.main",
														fontSize: 22,
														mb: 0.5,
													}}
												/>
												<Typography
													variant="h5"
													fontWeight={700}
												>
													{dashData?.hot ?? 0}
												</Typography>
												<Typography
													variant="caption"
													color="text.secondary"
												>
													Hot Lead
												</Typography>
											</Box>
										</Grid>
										<Grid size={4}>
											<Box
												sx={{
													border: "1px solid",
													borderColor: "divider",
													borderLeft: "3px solid",
													borderLeftColor:
														"warning.main",
													borderRadius: 1.5,
													p: 1.5,
													textAlign: "center",
												}}
											>
												<DeviceThermostatOutlinedIcon
													sx={{
														color: "warning.main",
														fontSize: 22,
														mb: 0.5,
													}}
												/>
												<Typography
													variant="h5"
													fontWeight={700}
												>
													{dashData?.warm ?? 0}
												</Typography>
												<Typography
													variant="caption"
													color="text.secondary"
												>
													Warm lead
												</Typography>
											</Box>
										</Grid>
										<Grid size={4}>
											<Box
												sx={{
													border: "1px solid",
													borderColor: "divider",
													borderLeft: "3px solid",
													borderLeftColor:
														"info.main",
													borderRadius: 1.5,
													p: 1.5,
													textAlign: "center",
												}}
											>
												<AcUnitOutlinedIcon
													sx={{
														color: "info.main",
														fontSize: 22,
														mb: 0.5,
													}}
												/>
												<Typography
													variant="h5"
													fontWeight={700}
												>
													{dashData?.cold ?? 0}
												</Typography>
												<Typography
													variant="caption"
													color="text.secondary"
												>
													Cold lead
												</Typography>
											</Box>
										</Grid>
									</Grid>
								</CardContent>
							</Card>
						</Grid>

						<Grid size={{ xs: 12, lg: 7 }}>
							<Card sx={{ height: "100%" }}>
								<CardContent
									sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}
								>
									<Box
										sx={{
											display: "flex",
											alignItems: "center",
											justifyContent: "space-between",
											mb: 2,
										}}
									>
										<Typography
											variant="subtitle1"
											fontWeight={700}
										>
											Stage Pipeline
										</Typography>
										<Select
											size="small"
											value={selectedCampaignId}
											onChange={e =>
												setSelectedCampaignId(
													e.target.value
												)
											}
											disabled={!customRangeReady}
											sx={{ fontSize: 13, minWidth: 190 }}
											displayEmpty
											MenuProps={{
												PaperProps: {
													sx: {
														maxHeight: 260,
														overflowY: "auto",
													},
												},
											}}
										>
											<MenuItem
												value=""
												sx={{ fontSize: 13 }}
											>
												All Campaigns
											</MenuItem>
											{(dashData?.campaigns ?? []).map(
												c => (
													<MenuItem
														key={c._id}
														value={c._id}
														sx={{ fontSize: 13 }}
													>
														{c.campaignName}
													</MenuItem>
												)
											)}
										</Select>
									</Box>
									<Box sx={{ minHeight: 120 }}>
										{pipelineLoading ? (
											<Stack
												alignItems="center"
												justifyContent="center"
												py={3}
											>
												<CircularProgress size={24} />
											</Stack>
										) : (
											<Stack spacing={2}>
												{stagePipeline.map(
													(item, idx) => {
														const pct =
															totalPipeline > 0
																? Math.round(
																		(item.leads /
																			totalPipeline) *
																			100
																	)
																: 0;
														return (
															<Box
																key={item.stage}
															>
																<Box
																	sx={{
																		display:
																			"flex",
																		justifyContent:
																			"space-between",
																		mb: 0.5,
																	}}
																>
																	<Typography
																		variant="body2"
																		fontWeight={
																			600
																		}
																	>
																		Stage{" "}
																		{
																			item.stage
																		}
																	</Typography>
																	<Typography
																		variant="body2"
																		color="text.secondary"
																	>
																		{
																			item.leads
																		}{" "}
																		leads (
																		{pct}%)
																	</Typography>
																</Box>
																<Box
																	sx={{
																		height: 8,
																		borderRadius: 4,
																		bgcolor:
																			"action.hover",
																	}}
																>
																	<Box
																		sx={{
																			height: 8,
																			borderRadius: 4,
																			bgcolor:
																				STAGE_COLORS[
																					idx
																				] ??
																				"#1976d2",
																			width: `${pct}%`,
																			transition:
																				"width 0.4s ease",
																		}}
																	/>
																</Box>
															</Box>
														);
													}
												)}
											</Stack>
										)}
									</Box>
								</CardContent>
							</Card>
						</Grid>
					</Grid>

					<Grid container spacing={2} sx={{ mb: 3 }}>
						<Grid size={{ xs: 12, lg: 6 }}>
							<Card
								sx={{
									height: "100%",
									display: "flex",
									flexDirection: "column",
								}}
							>
								<CardContent
									sx={{
										p: 2.5,
										"&:last-child": { pb: 2.5 },
										flex: 1,
										display: "flex",
										flexDirection: "column",
									}}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
										mb={2}
									>
										{mode === "today"
											? "Today's Activity"
											: mode === "week"
												? "Weekly Activity"
												: mode === "month"
													? "Monthly Activity"
													: "Activity"}
									</Typography>
									<Box
										sx={{
											flex: 1,
											minHeight: 240,
											"& .recharts-wrapper, & .recharts-wrapper *, & .recharts-surface":
												{ outline: "none !important" },
										}}
									>
										{chartLoading ? (
											<Stack
												height="100%"
												alignItems="center"
												justifyContent="center"
											>
												<CircularProgress size={28} />
											</Stack>
										) : activityData.length === 0 ? (
											<Stack
												height="100%"
												alignItems="center"
												justifyContent="center"
												spacing={1.5}
											>
												<Box
													sx={{
														width: 48,
														height: 48,
														borderRadius: "50%",
														bgcolor: "action.hover",
														display: "flex",
														alignItems: "center",
														justifyContent:
															"center",
													}}
												>
													<PhoneOutlinedIcon
														sx={{
															fontSize: 24,
															color: "text.disabled",
														}}
													/>
												</Box>
												<Typography
													variant="body2"
													fontWeight={600}
													color="text.secondary"
												>
													No calls yet
												</Typography>
												<Typography
													variant="caption"
													color="text.disabled"
												>
													Call activity will appear
													here once calls are made
												</Typography>
											</Stack>
										) : (
											<ResponsiveContainer
												width="100%"
												height="100%"
											>
												<BarChart
													data={activityData}
													margin={{
														top: 4,
														right: 8,
														left: 0,
														bottom: 0,
													}}
													barCategoryGap="42%"
													barGap={2}
													onClick={handleBarClick}
													style={{
														cursor: "pointer",
													}}
												>
													<CartesianGrid
														strokeDasharray="4 4"
														vertical={false}
														stroke={
															theme.palette
																.divider
														}
													/>
													<XAxis
														dataKey="label"
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
														label={{
															value: "Time",
															position:
																"insideBottom",
															offset: -2,
															style: {
																fontSize: 13,
																fill: theme
																	.palette
																	.text
																	.secondary,
																fontWeight: 600,
															},
														}}
													/>
													<YAxis
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
														allowDecimals={false}
														label={{
															value: "Total Calls",
															angle: -90,
															position:
																"insideLeft",
															offset: 15,
															style: {
																fontSize: 13,
																fill: theme
																	.palette
																	.text
																	.secondary,
																fontWeight: 600,
															},
														}}
													/>
													<ChartTooltip
														content={
															<CustomTooltip />
														}
														cursor={false}
													/>
													<Legend
														wrapperStyle={{
															fontSize: 13,
															paddingTop: 12,
														}}
														formatter={v =>
															v === "connected"
																? "Connected"
																: v ===
																	  "notConnected"
																	? "Not Connected"
																	: "Follow-ups"
														}
													/>
													<Bar
														dataKey="connected"
														name="connected"
														fill={
															theme.palette
																.success.main
														}
														maxBarSize={48}
														radius={[3, 3, 0, 0]}
													/>
													<Bar
														dataKey="followUps"
														name="followUps"
														fill={
															theme.palette
																.warning.main
														}
														maxBarSize={48}
														radius={[3, 3, 0, 0]}
													/>
													<Bar
														dataKey="notConnected"
														name="notConnected"
														fill={
															theme.palette.error
																.main
														}
														maxBarSize={48}
														radius={[3, 3, 0, 0]}
													/>
												</BarChart>
											</ResponsiveContainer>
										)}
									</Box>
								</CardContent>
							</Card>
						</Grid>

						<Grid size={{ xs: 12, lg: 6 }}>
							<Card sx={{ height: "100%" }}>
								<CardContent
									sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
										mb={1}
									>
										Lead Status
									</Typography>
									{leadStatusChartData.length === 0 ? (
										<Stack
											height={200}
											alignItems="center"
											justifyContent="center"
											spacing={1.5}
										>
											<Box
												sx={{
													width: 48,
													height: 48,
													borderRadius: "50%",
													bgcolor: "action.hover",
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
												}}
											>
												<PeopleAltOutlinedIcon
													sx={{
														fontSize: 24,
														color: "text.disabled",
													}}
												/>
											</Box>
											<Typography
												variant="body2"
												fontWeight={600}
												color="text.secondary"
											>
												No leads yet
											</Typography>
											<Typography
												variant="caption"
												color="text.disabled"
											>
												Lead status distribution will
												appear here
											</Typography>
										</Stack>
									) : (
										<>
											<Box
												sx={{
													"& .recharts-wrapper, & .recharts-wrapper *, & .recharts-surface":
														{
															outline:
																"none !important",
														},
												}}
											>
												<ResponsiveContainer
													width="100%"
													height={200}
												>
													<PieChart>
														<Pie
															data={
																leadStatusChartData
															}
															cx="50%"
															cy="50%"
															innerRadius={60}
															outerRadius={90}
															paddingAngle={2}
															dataKey="value"
														/>
														<ChartTooltip
															cursor={false}
															contentStyle={{
																background:
																	theme
																		.palette
																		.background
																		.paper,
																border: `1px solid ${theme.palette.divider}`,
																borderRadius: 8,
																fontSize: 13,
															}}
														/>
													</PieChart>
												</ResponsiveContainer>
											</Box>
											<Box
												sx={{
													display: "flex",
													flexWrap: "wrap",
													gap: 0.5,
													mt: 1,
												}}
											>
												{leadStatusChartData.map(
													item => (
														<Box
															key={item.name}
															sx={{
																display: "flex",
																alignItems:
																	"center",
																gap: 0.5,
																width: "48%",
																minWidth: 0,
															}}
														>
															<Box
																sx={{
																	width: 8,
																	height: 8,
																	borderRadius:
																		"50%",
																	bgcolor:
																		item.color,
																	flexShrink: 0,
																}}
															/>
															<Typography
																variant="caption"
																color="text.secondary"
																noWrap
																sx={{
																	fontSize: 11,
																	flex: 1,
																}}
															>
																{item.name}
															</Typography>
															<Typography
																variant="caption"
																fontWeight={600}
																sx={{
																	fontSize: 11,
																	color: item.color,
																	flexShrink: 0,
																}}
															>
																{totalLeadStatus >
																0
																	? `${Math.round((item.value / totalLeadStatus) * 100)}%`
																	: "0%"}
															</Typography>
														</Box>
													)
												)}
											</Box>
										</>
									)}
								</CardContent>
							</Card>
						</Grid>
					</Grid>

					<Grid container spacing={2} sx={{ mb: 3 }}>
						<Grid size={{ xs: 12, lg: 6 }}>
							<Card>
								<CardContent
									sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
										mb={2}
									>
										Growth Trend
									</Typography>
									<Box
										sx={{
											"& .recharts-wrapper, & .recharts-wrapper *, & .recharts-surface":
												{ outline: "none !important" },
										}}
									>
										{chartLoading ? (
											<Stack
												height={220}
												alignItems="center"
												justifyContent="center"
											>
												<CircularProgress size={24} />
											</Stack>
										) : growthData.length === 0 ? (
											<Stack
												height={220}
												alignItems="center"
												justifyContent="center"
												spacing={1.5}
											>
												<Box
													sx={{
														width: 48,
														height: 48,
														borderRadius: "50%",
														bgcolor: "action.hover",
														display: "flex",
														alignItems: "center",
														justifyContent:
															"center",
													}}
												>
													<TrendingUpOutlinedIcon
														sx={{
															fontSize: 24,
															color: "text.disabled",
														}}
													/>
												</Box>
												<Typography
													variant="body2"
													fontWeight={600}
													color="text.secondary"
												>
													No growth data yet
												</Typography>
												<Typography
													variant="caption"
													color="text.disabled"
												>
													Lead growth trend will
													appear here
												</Typography>
											</Stack>
										) : (
											<ResponsiveContainer
												width="100%"
												height={220}
											>
												<AreaChart
													data={growthData}
													margin={{
														top: 4,
														right: 8,
														left: 0,
														bottom: 16,
													}}
												>
													<defs>
														<linearGradient
															id="growthGrad"
															x1="0"
															y1="0"
															x2="0"
															y2="1"
														>
															<stop
																offset="5%"
																stopColor={
																	theme
																		.palette
																		.primary
																		.main
																}
																stopOpacity={
																	0.15
																}
															/>
															<stop
																offset="95%"
																stopColor={
																	theme
																		.palette
																		.primary
																		.main
																}
																stopOpacity={0}
															/>
														</linearGradient>
													</defs>
													<CartesianGrid
														strokeDasharray="4 4"
														vertical={false}
														stroke={
															theme.palette
																.divider
														}
													/>
													<XAxis
														dataKey="label"
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
														label={{
															value: "Time",
															position:
																"insideBottom",
															offset: -2,
															style: {
																fontSize: 13,
																fill: theme
																	.palette
																	.text
																	.secondary,
																fontWeight: 600,
															},
														}}
													/>
													<YAxis
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
														allowDecimals={false}
														label={{
															value: "Total Leads",
															angle: -90,
															position:
																"insideLeft",
															offset: 15,
															style: {
																fontSize: 13,
																fill: theme
																	.palette
																	.text
																	.secondary,
																fontWeight: 600,
															},
														}}
													/>
													<ChartTooltip
														cursor={false}
														contentStyle={{
															background:
																theme.palette
																	.background
																	.paper,
															border: `1px solid ${theme.palette.divider}`,
															borderRadius: 8,
															fontSize: 13,
														}}
													/>
													<Area
														type="monotone"
														dataKey="value"
														name="Total Leads"
														stroke={
															theme.palette
																.primary.main
														}
														strokeWidth={2}
														fill="url(#growthGrad)"
														dot={{
															fill: theme.palette
																.primary.main,
															r: 4,
														}}
														activeDot={{ r: 6 }}
													/>
												</AreaChart>
											</ResponsiveContainer>
										)}
									</Box>
								</CardContent>
							</Card>
						</Grid>
						<Grid size={{ xs: 12, lg: 6 }}>
							<Card>
								<CardContent
									sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
										mb={2}
									>
										Lead Sources
									</Typography>
									<Box
										sx={{
											"& .recharts-wrapper, & .recharts-wrapper *, & .recharts-surface":
												{ outline: "none !important" },
										}}
									>
										{leadSourcesData.length === 0 ? (
											<Stack
												height={220}
												alignItems="center"
												justifyContent="center"
												spacing={1.5}
											>
												<Box
													sx={{
														width: 48,
														height: 48,
														borderRadius: "50%",
														bgcolor: "action.hover",
														display: "flex",
														alignItems: "center",
														justifyContent:
															"center",
													}}
												>
													<PeopleAltOutlinedIcon
														sx={{
															fontSize: 24,
															color: "text.disabled",
														}}
													/>
												</Box>
												<Typography
													variant="body2"
													fontWeight={600}
													color="text.secondary"
												>
													No lead sources yet
												</Typography>
												<Typography
													variant="caption"
													color="text.disabled"
												>
													Lead source distribution
													will appear here
												</Typography>
											</Stack>
										) : (
											<ResponsiveContainer
												width="100%"
												height={220}
											>
												<BarChart
													layout="vertical"
													data={leadSourcesData}
													margin={{
														top: 4,
														right: 16,
														left: 0,
														bottom: 0,
													}}
													barCategoryGap="35%"
												>
													<CartesianGrid
														strokeDasharray="4 4"
														horizontal={false}
														stroke={
															theme.palette
																.divider
														}
													/>
													<XAxis
														type="number"
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
													/>
													<YAxis
														dataKey="source"
														type="category"
														axisLine={false}
														tickLine={false}
														tick={{
															fontSize: 12,
															fill: theme.palette
																.text.secondary,
														}}
														width={100}
													/>
													<ChartTooltip
														cursor={false}
														contentStyle={{
															background:
																theme.palette
																	.background
																	.paper,
															border: `1px solid ${theme.palette.divider}`,
															borderRadius: 8,
															fontSize: 13,
														}}
														formatter={v => [
															v,
															"Leads",
														]}
													/>
													<Bar
														dataKey="leads"
														name="Leads"
														fill="#f57c00"
														maxBarSize={20}
														radius={[0, 3, 3, 0]}
													/>
												</BarChart>
											</ResponsiveContainer>
										)}
									</Box>
								</CardContent>
							</Card>
						</Grid>
					</Grid>
					<Grid container spacing={2}>
						<Grid size={{ xs: 12, lg: 7 }}>
							<Card variant="outlined">
								<Box
									sx={{
										p: 2,
										borderBottom: 1,
										borderColor: "divider",
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
									}}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
									>
										Recent Leads
									</Typography>
								</Box>

								{recentLeadsRows.length === 0 ? (
									<Stack
										alignItems="center"
										justifyContent="center"
										spacing={1.5}
										py={4}
									>
										<Box
											sx={{
												width: 48,
												height: 48,
												borderRadius: "50%",
												bgcolor: "action.hover",
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
											}}
										>
											<PeopleAltOutlinedIcon
												sx={{
													fontSize: 24,
													color: "text.disabled",
												}}
											/>
										</Box>
										<Typography
											variant="body2"
											fontWeight={600}
											color="text.secondary"
										>
											No leads yet
										</Typography>
										<Typography
											variant="caption"
											color="text.disabled"
										>
											Recent leads will appear here once
											added
										</Typography>
									</Stack>
								) : (
									<>
										<Box
											sx={{
												display: {
													xs: "none",
													sm: "block",
												},
											}}
										>
											<Table size="small">
												<TableHead>
													<TableRow>
														{[
															"Name",
															"School",
															"Class",
															"Source",
															"Status",
														].map(col => (
															<TableCell
																key={col}
																sx={{
																	fontWeight: 600,
																	color: "text.secondary",
																	fontSize: 13,
																	whiteSpace:
																		"nowrap",
																}}
															>
																{col}
															</TableCell>
														))}
													</TableRow>
												</TableHead>
												<TableBody>
													{recentLeadsRows.map(
														lead => (
															<TableRow
																key={lead._id}
																sx={{
																	"&:last-child td":
																		{
																			border: 0,
																		},
																}}
															>
																<TableCell
																	sx={{
																		fontWeight: 600,
																		fontSize: 13,
																		maxWidth: 160,
																		whiteSpace:
																			"nowrap",
																		overflow:
																			"hidden",
																		textOverflow:
																			"ellipsis",
																		textTransform:
																			"capitalize",
																	}}
																>
																	<MuiTooltip
																		title={
																			lead.name
																		}
																	>
																		<span>
																			{
																				lead.name
																			}
																		</span>
																	</MuiTooltip>
																</TableCell>
																<TableCell
																	sx={{
																		color: "text.secondary",
																		fontSize: 13,
																	}}
																>
																	{
																		lead.school
																	}
																</TableCell>
																<TableCell
																	sx={{
																		color: "text.secondary",
																		fontSize: 13,
																	}}
																>
																	{lead.class}
																</TableCell>
																<TableCell
																	sx={{
																		color: "text.secondary",
																		fontSize: 13,
																	}}
																>
																	{
																		lead.source
																	}
																</TableCell>
																<TableCell>
																	<MuiTooltip
																		title={
																			lead.statusLabel
																		}
																	>
																		<Chip
																			label={
																				lead.statusLabel
																			}
																			size="small"
																			color={
																				lead.statusColor
																			}
																			variant="outlined"
																			sx={{
																				width: 124,
																				justifyContent:
																					"center",
																				"& .MuiChip-label":
																					{
																						display:
																							"block",
																						width: "100%",
																						textAlign:
																							"center",
																						overflow:
																							"hidden",
																						textOverflow:
																							"ellipsis",
																						whiteSpace:
																							"nowrap",
																					},
																			}}
																		/>
																	</MuiTooltip>
																</TableCell>
															</TableRow>
														)
													)}
												</TableBody>
											</Table>
										</Box>

										<Stack
											spacing={1}
											sx={{
												display: {
													xs: "flex",
													sm: "none",
												},
												p: 1.5,
											}}
										>
											{recentLeadsRows.map(lead => (
												<Box
													key={lead._id}
													sx={{
														border: "1px solid",
														borderColor: "divider",
														borderRadius: 2,
														p: 1.5,
														display: "flex",
														alignItems: "center",
														gap: 1.5,
													}}
												>
													{/* Avatar */}
													<Avatar
														src={fallbackImage({
															firstName:
																lead.name?.split(
																	" "
																)[0] ?? "",
															lastName:
																lead.name?.split(
																	" "
																)[1] ?? "",
														})}
														sx={{
															width: 36,
															height: 36,
															flexShrink: 0,
														}}
													/>

													<Box
														sx={{
															flex: 1,
															minWidth: 0,
														}}
													>
														<Typography
															variant="body2"
															fontWeight={700}
															sx={{
																textTransform:
																	"capitalize",
															}}
															noWrap
														>
															{lead.name}
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
															noWrap
															display="block"
														>
															{lead.school}
														</Typography>
														<Box
															sx={{
																display: "flex",
																gap: 0.75,
																mt: 0.25,
																flexWrap:
																	"wrap",
															}}
														>
															<Typography
																variant="caption"
																color="text.disabled"
															>
																{lead.class}
															</Typography>
															<Typography
																variant="caption"
																color="text.disabled"
															>
																•
															</Typography>
															<Typography
																variant="caption"
																color="text.disabled"
															>
																{lead.source}
															</Typography>
														</Box>
													</Box>

													<MuiTooltip
														title={lead.statusLabel}
													>
														<Chip
															label={
																lead.statusLabel
															}
															size="small"
															color={
																lead.statusColor
															}
															variant="outlined"
															sx={{
																flexShrink: 0,
																maxWidth: 110,
																"& .MuiChip-label":
																	{
																		overflow:
																			"hidden",
																		textOverflow:
																			"ellipsis",
																		whiteSpace:
																			"nowrap",
																	},
															}}
														/>
													</MuiTooltip>
												</Box>
											))}
										</Stack>
									</>
								)}
							</Card>
						</Grid>

						<Grid size={{ xs: 12, lg: 5 }}>
							<Card variant="outlined" sx={{ height: "100%" }}>
								<Box
									sx={{
										p: 2,
										borderBottom: 1,
										borderColor: "divider",
									}}
								>
									<Typography
										variant="subtitle1"
										fontWeight={700}
									>
										Top Callers
									</Typography>
								</Box>
								<CardContent sx={{ p: 0 }}>
									{(dashData?.topCallers ?? []).length ===
									0 ? (
										<Stack
											alignItems="center"
											justifyContent="center"
											spacing={1.5}
											py={4}
										>
											<Box
												sx={{
													width: 48,
													height: 48,
													borderRadius: "50%",
													bgcolor: "action.hover",
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
												}}
											>
												<PhoneOutlinedIcon
													sx={{
														fontSize: 24,
														color: "text.disabled",
													}}
												/>
											</Box>
											<Typography
												variant="body2"
												fontWeight={600}
												color="text.secondary"
											>
												No callers yet
											</Typography>
											<Typography
												variant="caption"
												color="text.disabled"
											>
												Top callers will appear here
												once calls are made
											</Typography>
										</Stack>
									) : (
										(dashData?.topCallers ?? []).map(
											(caller, index) => (
												<Box key={caller.callerId}>
													<Box
														sx={{
															display: "flex",
															alignItems:
																"center",
															px: 2,
															py: 1.75,
															gap: 1.5,
														}}
													>
														<Box
															sx={{
																width: 32,
																height: 32,
																borderRadius:
																	"50%",
																bgcolor:
																	"primary.main",
																opacity:
																	1 -
																	index * 0.2,
																display: "flex",
																alignItems:
																	"center",
																justifyContent:
																	"center",
																flexShrink: 0,
															}}
														>
															<Typography
																variant="caption"
																fontWeight={700}
																color="#fff"
															>
																{caller.rank}
															</Typography>
														</Box>
														<Box
															sx={{
																flex: 1,
																minWidth: 0,
															}}
														>
															<Typography
																variant="body2"
																fontWeight={700}
																noWrap
															>
																{caller.name}
															</Typography>
														</Box>
														<Typography
															variant="body2"
															fontWeight={700}
															color="success.main"
														>
															{caller.totalCalls}{" "}
															calls
														</Typography>
													</Box>
													{index <
														(
															dashData?.topCallers ??
															[]
														).length -
															1 && (
														<Box
															sx={{
																height: 1,
																bgcolor:
																	"divider",
																mx: 2,
															}}
														/>
													)}
												</Box>
											)
										)
									)}
								</CardContent>
							</Card>
						</Grid>
					</Grid>
					<Dialog
						open={Boolean(modalData)}
						onClose={handleCloseModal}
						maxWidth="sm"
						fullWidth
						PaperProps={{
							sx: {
								borderRadius: { xs: 1, sm: 1 },
								m: { xs: 1.5, sm: 3 },
								width: { xs: "calc(100% - 60px)", sm: "100%" },
								height: { xs: "85vh", sm: "80vh" },
								minHeight: { xs: "85vh", sm: "80vh" },
								maxHeight: { xs: "85vh", sm: "80vh" },
								display: "flex",
								flexDirection: "column",
							},
						}}
					>
						<DialogTitle
							sx={{
								fontWeight: 700,
								fontSize: { xs: 16, sm: 18 },
								pb: 1,
								pr: 6,
								flexShrink: 0,
								borderBottom: "1px solid",
								borderColor: "divider",
							}}
						>
							All Calls — {modalData?.label}
							{modalData && modalData.total > 0 && (
								<Typography
									component="span"
									variant="caption"
									color="text.secondary"
									sx={{ ml: 1, fontWeight: 400 }}
								>
									({modalData.total} total)
								</Typography>
							)}
							<IconButton
								size="small"
								onClick={handleCloseModal}
								sx={{
									position: "absolute",
									right: 16,
									top: 14,
								}}
							>
								<CloseIcon fontSize="small" />
							</IconButton>
						</DialogTitle>

						<DialogContent
							sx={{
								pt: 1.5,
								pb: 2.5,
								px: { xs: 1.5, sm: 2.5 },
								overflowY: "auto",
								flex: 1,
							}}
							onScroll={(e: React.UIEvent<HTMLDivElement>) => {
								const el = e.currentTarget;
								if (
									el.scrollTop + el.clientHeight >=
										el.scrollHeight - 30 &&
									!modalLoading &&
									modalData &&
									modalData.page < modalData.totalPages
								) {
									fetchModalDetails(
										modalData.groupValue,
										modalData.label,
										modalData.page + 1
									);
								}
							}}
						>
							{modalData?.details.length === 0 && modalLoading ? (
								<Stack
									alignItems="center"
									justifyContent="center"
									py={6}
								>
									<CircularProgress size={28} />
								</Stack>
							) : (
								<Stack spacing={1.5} mt={1}>
									{modalData?.details.map((d, i) => (
										<Box
											key={i}
											sx={{
												border: "1px solid",
												borderColor: "divider",
												borderRadius: 1,
												p: { xs: 1.25, sm: 1.5 },
												display: "flex",
												alignItems: "center",
												gap: { xs: 1, sm: 1.5 },
											}}
										>
											<Avatar
												src={fallbackImage({
													firstName:
														d.leadName?.split(
															" "
														)[0] ?? "",
													lastName:
														d.leadName?.split(
															" "
														)[1] ?? "",
												})}
												sx={{
													width: { xs: 32, sm: 36 },
													height: { xs: 32, sm: 36 },
													flexShrink: 0,
												}}
											/>
											<Box sx={{ flex: 1, minWidth: 0 }}>
												<MuiTooltip
													title={d.leadName}
													placement="top"
												>
													<Typography
														fontWeight={700}
														noWrap
														sx={{
															fontSize: {
																xs: 13,
																sm: 14,
															},
														}}
													>
														{d.leadName}
													</Typography>
												</MuiTooltip>
												<MuiTooltip
													title={d.campaign}
													placement="bottom"
												>
													<Typography
														variant="caption"
														color="text.secondary"
														noWrap
														display="block"
														sx={{
															fontSize: {
																xs: 11,
																sm: 12,
															},
														}}
													>
														{d.campaign}
													</Typography>
												</MuiTooltip>
											</Box>
											<Box
												sx={{
													flexShrink: 0,
													textAlign: "right",
													maxWidth: {
														xs: 90,
														sm: 130,
													},
												}}
											>
												<Typography
													fontWeight={700}
													display="block"
													sx={{
														fontSize: {
															xs: 11,
															sm: 12,
														},
														color:
															d.status ===
															"Connected"
																? "success.main"
																: d.status ===
																	  "Follow-up"
																	? "warning.main"
																	: "error.main",
														whiteSpace: "normal",
														wordBreak: "break-word",
														lineHeight: 1.3,
													}}
												>
													{callingStatusNumToStr[
														d.actualStatus
													] ?? d.status}
												</Typography>
												<Typography
													color="text.disabled"
													sx={{
														fontSize: {
															xs: 10,
															sm: 12,
														},
													}}
												>
													{d.time}
												</Typography>
											</Box>
										</Box>
									))}

									{modalLoading &&
										(modalData?.details?.length ?? 0) >
											0 && (
											<Stack alignItems="center" py={1.5}>
												<CircularProgress size={20} />
											</Stack>
										)}
								</Stack>
							)}
						</DialogContent>
					</Dialog>
				</>
			)}
		</Box>
	);
};

export default AdminDashboard;
