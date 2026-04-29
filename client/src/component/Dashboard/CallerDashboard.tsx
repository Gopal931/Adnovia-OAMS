import { useCallback, useEffect, useState } from "react";
import {
	Box,
	Card,
	CardContent,
	Chip,
	CircularProgress,
	Dialog,
	DialogContent,
	DialogTitle,
	Divider,
	Grid,
	IconButton,
	Stack,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	TextField,
	Typography,
} from "@mui/material";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import CloseIcon from "@mui/icons-material/Close";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import {
	BarChart,
	Bar,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	Legend,
	ResponsiveContainer,
} from "recharts";
import apiClient from "../../config/axios";
import { callingStatusNumToStr } from "../../constants/index";
import { leadStatusColor, formatDate } from "../common/index";
import FullScreenLoader from "../FullScreenLoader";
import { useTheme } from "@mui/material/styles";
import type {
	CallDetail,
	ChartDataPoint,
	ChartTotals,
	RecentLead,
	DashboardData,
	ChartMode,
	CustomBarShapeProps,
} from "../../types/index";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import { useNotification } from "../../contexts/NotificationContext";
import { getErrorMessage } from "../common/index";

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
							: "Follow-ups"}{" "}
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
	value: number;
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
const CallerDashboard = () => {
	const [dashData, setDashData] = useState<DashboardData | null>(null);
	const [dashLoading, setDashLoading] = useState(true);

	const [chartMode, setChartMode] = useState<ChartMode>("today");
	const [customFrom, setCustomFrom] = useState("");
	const [customTo, setCustomTo] = useState("");
	const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
	const [chartTotals, setChartTotals] = useState<ChartTotals>({
		total: 0,
		connected: 0,
		notConnected: 0,
		followUps: 0,
	});
	const [chartLoading, setChartLoading] = useState(true);
	const [activeBar, setActiveBar] = useState<string | null>(null);
	const [modalData, setModalData] = useState<{
		label: string;
		details: CallDetail[];
	} | null>(null);
	const theme = useTheme();
	const { showNotification } = useNotification();
	useEffect(() => {
		const fetchDashboard = async () => {
			setDashLoading(true);
			try {
				const res = await apiClient.get(
					"/api/dashboard/caller-dashboard"
				);
				setDashData(res.data.data);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
				setDashData({
					assignedCampaigns: 0,
					totalLeads: 0,
					pendingFollowUps: 0,
					leadsByStatus: {},
					recentLeads: [],
				});
			} finally {
				setDashLoading(false);
			}
		};
		fetchDashboard();
	}, []);

	const fetchChartData = useCallback(
		async (mode: ChartMode, from?: string, to?: string) => {
			setChartLoading(true);
			setActiveBar(null);
			try {
				const params: Record<string, string> = { mode };
				if (mode === "custom" && from && to) {
					params.from = from;
					params.to = to;
				}
				const res = await apiClient.get(
					"/api/dashboard/caller-dashboard/calls-chart",
					{
						params,
					}
				);
				setChartData(res.data.data.chartData ?? []);
				setChartTotals(
					res.data.data.totals ?? {
						total: 0,
						connected: 0,
						notConnected: 0,
						followUps: 0,
					}
				);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
				setChartData([]);
				setChartTotals({
					total: 0,
					connected: 0,
					notConnected: 0,
					followUps: 0,
				});
			} finally {
				setChartLoading(false);
			}
		},
		[]
	);

	const customRangeReady = chartMode !== "custom" || (customFrom && customTo);

	const todayDate = new Date().toISOString().split("T")[0];

	useEffect(() => {
		if (chartMode !== "custom") {
			fetchChartData(chartMode);
		} else if (chartMode === "custom" && !customRangeReady) {
			// Clear chart data when custom mode is selected but no dates are chosen
			setChartData([]);
			setChartTotals({
				total: 0,
				connected: 0,
				notConnected: 0,
				followUps: 0,
			});
			setChartLoading(false);
		}
	}, [chartMode, customRangeReady, fetchChartData]);

	useEffect(() => {
		if (chartMode === "custom" && customRangeReady) {
			fetchChartData("custom", customFrom, customTo);
		}
	}, [chartMode, customFrom, customTo, customRangeReady, fetchChartData]);

	const handleBarClick = (data: { activeLabel?: string | number }) => {
		if (!data?.activeLabel) return;
		const pt = chartData.find(c => c.label === data.activeLabel);
		if (!pt || pt.details.length === 0) return;
		setActiveBar(pt.label);
		setModalData({ label: pt.label, details: pt.details });
	};

	const handleCloseModal = () => {
		setModalData(null);
		setActiveBar(null);
	};

	const leadStatusRows = Object.entries(callingStatusNumToStr)
		.sort(([a], [b]) => Number(a) - Number(b))
		.map(([statusNum, statusLabel]) => ({
			status: statusLabel,
			count: dashData?.leadsByStatus?.[Number(statusNum)] ?? 0,
			color: leadStatusColor(Number(statusNum)),
		}));

	const recentCallRows = (dashData?.recentLeads ?? []).map(lead => ({
		_id: lead._id,
		name: getLeadName(lead),
		campaign: lead.campaignId?.campaignName ?? "—",
		date: formatDate(lead.lastCallDate),
		status: callingStatusNumToStr[lead.leadStatus] ?? "—",
		color: leadStatusColor(lead.leadStatus),
		campaignId: lead.campaignId?._id,
	}));
	if (dashLoading) return <FullScreenLoader />;

	return (
		<Box sx={{ p: 1 }}>
			<Grid container spacing={2} sx={{ mb: 3 }}>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Assigned Campaigns"
						value={dashData?.assignedCampaigns ?? 0}
						icon={CampaignOutlinedIcon}
						iconBg="rgba(25, 118, 210, 0.1)"
						iconColor={theme.palette.primary.main}
						loading={dashLoading}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Total Assigned Leads"
						value={dashData?.totalLeads ?? 0}
						icon={PeopleAltOutlinedIcon}
						iconBg="rgba(25, 118, 210, 0.1)"
						iconColor={theme.palette.primary.main}
						loading={dashLoading}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Pending Follow-ups Leads"
						value={dashData?.pendingFollowUps ?? 0}
						icon={EventAvailableOutlinedIcon}
						iconBg="rgba(237, 108, 2, 0.1)"
						iconColor={theme.palette.warning.main}
						loading={dashLoading}
					/>
				</Grid>
			</Grid>

			<Card sx={{ mb: 3 }}>
				<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
					<Stack
						direction={{ xs: "column", sm: "row" }}
						alignItems={{ xs: "flex-start", sm: "flex-start" }}
						justifyContent="space-between"
						gap={1.5}
						mb={1}
					>
						<Box>
							<Typography variant="subtitle1" fontWeight={700}>
								Calls Overview
							</Typography>
							<Typography variant="body2" color="text.secondary">
								Total: {chartTotals.total} · Connected:{" "}
								{chartTotals.connected} · Not Connected:{" "}
								{chartTotals.notConnected} · Follow-ups:{" "}
								{chartTotals.followUps}
							</Typography>
						</Box>
						<Box
							sx={{
								display: "flex",
								bgcolor: "action.hover",
								borderRadius: 2,
								p: 0.5,
								gap: 0.5,
								flexShrink: 0,
								overflowX: "auto",
								"&::-webkit-scrollbar": { display: "none" },
								scrollbarWidth: "none",
							}}
						>
							{(["today", "week", "custom"] as const).map(
								mode => (
									<Box
										key={mode}
										onClick={() => {
											setChartMode(mode);
											setActiveBar(null);
										}}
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
											bgcolor:
												chartMode === mode
													? "background.paper"
													: "transparent",
											color:
												chartMode === mode
													? "primary.main"
													: "text.secondary",
											boxShadow:
												chartMode === mode
													? "0 1px 3px rgba(0,0,0,0.12)"
													: "none",
											userSelect: "none",
											"&:hover": {
												bgcolor:
													chartMode === mode
														? "background.paper"
														: "action.selected",
												color:
													chartMode === mode
														? "primary.main"
														: "text.primary",
											},
										}}
									>
										{mode === "today"
											? "Today"
											: mode === "week"
												? "Week"
												: "Custom Date"}
									</Box>
								)
							)}
						</Box>
					</Stack>

					{chartMode === "custom" && (
						<Stack
							direction="row"
							spacing={1}
							mb={1.5}
							alignItems="center"
							justifyContent={{
								xs: "space-between",
								sm: "flex-start",
							}}
						>
							<Typography variant="body2" color="text.secondary">
								From
							</Typography>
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

					<Typography
						variant="caption"
						color="text.secondary"
						display="block"
						mb={1}
					>
						{chartData.length > 0
							? "Click on any bar to see call details"
							: ""}
					</Typography>

					<Box
						sx={{
							"& .recharts-wrapper, & .recharts-wrapper *, & .recharts-surface":
								{ outline: "none !important" },
						}}
					>
						{!customRangeReady ? (
							<Stack
								height={280}
								alignItems="center"
								justifyContent="center"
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
										sx={{
											fontSize: 32,
											color: "primary.main",
										}}
									/>
								</Box>
								<Typography variant="h6" fontWeight={700}>
									Select a Date Range
								</Typography>
								<Typography
									variant="body2"
									color="text.secondary"
									textAlign="center"
								>
									Please select both From and To dates to view
									your Costom range Dashboard
								</Typography>
							</Stack>
						) : chartLoading ? (
							<Stack
								height={280}
								alignItems="center"
								justifyContent="center"
							>
								<CircularProgress size={28} />
							</Stack>
						) : chartData.length === 0 ? (
							<Stack
								height={280}
								alignItems="center"
								justifyContent="center"
								spacing={1.5}
							>
								<Box
									sx={{
										width: 58,
										height: 58,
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
									No calls yet
								</Typography>
								<Typography
									variant="caption"
									color="text.disabled"
								>
									Call activity will appear here once calls
									are made
								</Typography>
							</Stack>
						) : (
							<ResponsiveContainer width="100%" height={280}>
								<BarChart
									data={chartData}
									margin={{
										top: 4,
										right: 8,
										left: 10,
										bottom: 0,
									}}
									barCategoryGap="42%"
									barGap={3}
									onClick={handleBarClick}
									style={{ cursor: "pointer" }}
								>
									<CartesianGrid
										strokeDasharray="4 4"
										vertical={false}
										stroke={theme.palette.divider}
									/>
									<XAxis
										dataKey="label"
										axisLine={false}
										tickLine={false}
										tick={{
											fontSize: 12,
											fill: theme.palette.text.secondary,
										}}
									/>
									<YAxis
										axisLine={false}
										tickLine={false}
										tick={{
											fontSize: 12,
											fill: theme.palette.text.secondary,
										}}
										allowDecimals={false}
										label={{
											value: "Total Calls",
											angle: -90,
											position: "insideLeft",
											offset: 20,
											style: {
												fontSize: 12,
												fill: theme.palette.text
													.secondary,
												fontWeight: 500,
											},
										}}
									/>
									<Tooltip
										content={<CustomTooltip />}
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
												: v === "notConnected"
													? "Not Connected"
													: "Follow-ups"
										}
									/>
									<Bar
										dataKey="connected"
										name="connected"
										fill={theme.palette.success.main}
										maxBarSize={48}
										shape={(props: CustomBarShapeProps) => (
											<rect
												x={props.x}
												y={props.y}
												width={props.width}
												height={props.height}
												rx={3}
												ry={3}
												fill={
													activeBar === props.label
														? theme.palette.success
																.dark
														: theme.palette.success
																.main
												}
											/>
										)}
									/>

									<Bar
										dataKey="followUps"
										name="followUps"
										fill={theme.palette.warning.main}
										maxBarSize={48}
										shape={(props: CustomBarShapeProps) => (
											<rect
												x={props.x}
												y={props.y}
												width={props.width}
												height={props.height}
												rx={3}
												ry={3}
												fill={
													activeBar === props.label
														? theme.palette.warning
																.dark
														: theme.palette.warning
																.main
												}
											/>
										)}
									/>

									<Bar
										dataKey="notConnected"
										name="notConnected"
										fill={theme.palette.error.main}
										maxBarSize={48}
										shape={(props: CustomBarShapeProps) => (
											<rect
												x={props.x}
												y={props.y}
												width={props.width}
												height={props.height}
												rx={3}
												ry={3}
												fill={
													activeBar === props.label
														? theme.palette.error
																.dark
														: theme.palette.error
																.main
												}
											/>
										)}
									/>
								</BarChart>
							</ResponsiveContainer>
						)}
					</Box>
				</CardContent>
			</Card>

			<Grid container spacing={3}>
				<Grid size={{ xs: 12, lg: 6 }}>
					<Card variant="outlined">
						<Box
							sx={{
								p: 2,
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Lead Status Breakdown
							</Typography>
						</Box>
						<CardContent sx={{ p: 0 }}>
							{dashLoading ? (
								<Stack
									alignItems="center"
									justifyContent="center"
									py={4}
								>
									<CircularProgress size={24} />
								</Stack>
							) : leadStatusRows.length === 0 ? (
								<Box sx={{ px: 2, py: 3 }}>
									<Typography
										variant="body2"
										color="text.secondary"
									>
										No leads yet
									</Typography>
								</Box>
							) : (
								leadStatusRows.map((item, index) => (
									<Box key={item.status}>
										<Box
											sx={{
												display: "flex",
												justifyContent: "space-between",
												alignItems: "center",
												px: 2,
												py: 1.5,
											}}
										>
											<Typography
												variant="body2"
												fontWeight={500}
											>
												{item.status}
											</Typography>
											<Chip
												label={item.count}
												size="small"
												color={item.color}
												variant="outlined"
											/>
										</Box>
										{index < leadStatusRows.length - 1 && (
											<Divider />
										)}
									</Box>
								))
							)}
						</CardContent>
					</Card>
				</Grid>

				<Grid size={{ xs: 12, lg: 6 }}>
					<Card variant="outlined">
						<Box
							sx={{
								p: 2,
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Recent Calls
							</Typography>
						</Box>
						<CardContent sx={{ p: 0 }}>
							{dashLoading ? (
								<Stack
									alignItems="center"
									justifyContent="center"
									py={4}
								></Stack>
							) : recentCallRows.length === 0 ? (
								<Box sx={{ px: 2, py: 3 }}>
									<Typography
										variant="body2"
										color="text.secondary"
									>
										No recent calls yet
									</Typography>
								</Box>
							) : (
								recentCallRows.map((call, index) => (
									<Box key={call._id}>
										<Box
											sx={{
												display: "flex",
												justifyContent: "space-between",
												alignItems: {
													xs: "flex-start",
													sm: "center",
												},
												flexDirection: {
													xs: "column",
													sm: "row",
												},
												gap: { xs: 1, sm: 0 },
												px: 2,
												py: 1.5,
											}}
										>
											<Box
												sx={{
													minWidth: 0,
													flex: 1,
													width: "100%",
													mr: { sm: 1 },
												}}
											>
												<Typography
													variant="body2"
													fontWeight={600}
													noWrap
												>
													{call.name}
												</Typography>
												<Typography
													variant="caption"
													color="text.secondary"
													display="block"
													noWrap
												>
													{call.campaign} ·{" "}
													{call.date}
												</Typography>
											</Box>
											<Chip
												label={call.status}
												size="small"
												color={call.color}
												variant="outlined"
												sx={{
													flexShrink: 0,
													maxWidth: "100%",
													"& .MuiChip-label": {
														display: "block",
														overflow: "hidden",
														textOverflow:
															"ellipsis",
														whiteSpace: "nowrap",
													},
												}}
											/>
										</Box>
										{index < recentCallRows.length - 1 && (
											<Divider />
										)}
									</Box>
								))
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
			>
				<DialogTitle
					sx={{ fontWeight: 700, fontSize: 18, pb: 1, pr: 6 }}
				>
					All Calls — {modalData?.label}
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
				<DialogContent sx={{ pt: 0, pb: 2.5 }}>
					<Table size="small">
						<TableHead>
							<TableRow>
								{[
									"Lead Name",
									"Campaign",
									"Status",
									"Time",
								].map(col => (
									<TableCell
										key={col}
										sx={{
											fontWeight: 600,
											color: "text.secondary",
											fontSize: 13,
										}}
									>
										{col}
									</TableCell>
								))}
							</TableRow>
						</TableHead>
						<TableBody>
							{modalData?.details.map((d, i) => (
								<TableRow
									key={i}
									sx={{ "&:last-child td": { border: 0 } }}
								>
									<TableCell
										sx={{ fontWeight: 600, fontSize: 13 }}
									>
										{d.leadName}
									</TableCell>
									<TableCell
										sx={{
											color: "text.secondary",
											fontSize: 13,
										}}
									>
										{d.campaign}
									</TableCell>
									<TableCell>
										<Typography
											variant="body2"
											fontWeight={600}
											color={
												d.status === "Connected"
													? "success.main"
													: d.status === "Follow-up"
														? "warning.main"
														: "error.main"
											}
										>
											{callingStatusNumToStr[
												d.actualStatus
											] ?? d.status}
										</Typography>
									</TableCell>
									<TableCell sx={{ fontSize: 13 }}>
										{d.time}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</DialogContent>
			</Dialog>
		</Box>
	);
};

export default CallerDashboard;
