import { useState } from "react";
import type { NavigateFunction } from "react-router-dom";
import { Tooltip } from "@mui/material";
import { useTheme, alpha } from "@mui/material/styles";
import {
	Box,
	Stack,
	Card,
	CardContent,
	Typography,
	Button,
	Avatar,
	Chip,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Autocomplete,
	TextField,
	LinearProgress,
} from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import HistoryIcon from "@mui/icons-material/History";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import PhoneIcon from "@mui/icons-material/Phone";
import PhoneInTalkIcon from "@mui/icons-material/PhoneInTalk";
import PhoneDisabledIcon from "@mui/icons-material/PhoneDisabled";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WhatshotIcon from "@mui/icons-material/Whatshot";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import LayersIcon from "@mui/icons-material/Layers";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import AssessmentIcon from "@mui/icons-material/Assessment";
import CallerModal from "../Modals/CallerModal";
import LeadUploadModal from "../Modals/LeadUploadModal";
import { formatDate } from "../common/index.js";
import { campaignStatusValues, STAGES, STAGE_COLORS } from "../../constants";
import type {
	CampaignAssignedCaller,
	Campaign,
	AdminStats,
	IntentCardProps,
} from "../../types/index.ts";
import { fallbackImage } from "../../utils/index.ts";
import PeopleIcon from "@mui/icons-material/People";

interface AdminProps {
	id: string;
	navigate: NavigateFunction;
	stats: AdminStats | null;
	handleOpenEditCallers: () => void;
	setUploadModalOpen: (val: boolean) => void;
	uploadModalOpen: boolean;
	uploadColor: "primary" | "warning";
	uploadLabel: string;
	uploadLoading: boolean;
	handleUploadSuccess: () => void;
	isMobile: boolean;
	editCallersOpen: boolean;
	setEditCallersOpen: (val: boolean) => void;
	allCallers: CampaignAssignedCaller[];
	loadingCallers: boolean;
	callerSearchTerm: string;
	setCallerSearchTerm: (val: string) => void;
	selectedCallerIds: string[];
	setSelectedCallerIds: (val: string[]) => void;
	savingCallers: boolean;
	handleSaveCallers: () => void;
}

const IntentCard = ({
	title,
	subtitle,
	count,
	percentage,
	statuses,
	color,
	bgColor,
	iconBg,
	icon,
}: IntentCardProps) => {
	const theme = useTheme();
	return (
		<Card
			variant="outlined"
			sx={{
				borderColor: theme.palette.divider,
				bgcolor: bgColor,
				borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
			}}
		>
			<CardContent sx={{ p: theme.spacing(2.5) }}>
				<Stack
					direction="row"
					alignItems="center"
					spacing={theme.spacing(1.5)}
					mb={theme.spacing(2)}
				>
					<Avatar sx={{ bgcolor: iconBg, width: 40, height: 40 }}>
						<Box sx={{ color, display: "flex" }}>{icon}</Box>
					</Avatar>
					<Box>
						<Typography variant="h6" component="p">
							{title}
						</Typography>
						<Typography variant="body2" color="text.secondary">
							{subtitle}
						</Typography>
					</Box>
				</Stack>

				<Stack
					direction="row"
					alignItems="baseline"
					spacing={theme.spacing(1)}
					mb={theme.spacing(1)}
				>
					<Typography variant="h3" component="p" sx={{ color }}>
						{count}
					</Typography>
					<Typography variant="body2" color="text.secondary">
						{percentage}%
					</Typography>
				</Stack>

				<LinearProgress
					variant="determinate"
					value={percentage}
					sx={{
						height: 6,
						borderRadius: theme.shape.borderRadius,
						mb: theme.spacing(2),
						bgcolor: alpha(color, 0.15),
						"& .MuiLinearProgress-bar": {
							bgcolor: color,
							borderRadius: theme.shape.borderRadius,
						},
					}}
				/>

				{statuses.length > 0 && (
					<Stack spacing={theme.spacing(0.75)}>
						{statuses.map(s => (
							<Stack
								key={s.code}
								direction="row"
								justifyContent="space-between"
								alignItems="center"
							>
								<Typography
									variant="caption"
									color="text.secondary"
								>
									{s.label}
								</Typography>
								<Chip
									label={s.count}
									size="small"
									sx={{
										height: 20,
										fontSize:
											theme.typography.body2.fontSize,
										fontWeight:
											theme.typography.h1.fontWeight,
										bgcolor: alpha(color, 0.12),
										color,
										borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
									}}
								/>
							</Stack>
						))}
					</Stack>
				)}
			</CardContent>
		</Card>
	);
};

const AdminCampaignDetails = (props: AdminProps) => {
	const { id, navigate, stats } = props;
	const theme = useTheme();

	const [callerModalOpen, setCallerModalOpen] = useState(false);

	const isInactive =
		stats?.campaign?.campaignStatus === campaignStatusValues.Inactive;

	const getCallerLabel = (caller: CampaignAssignedCaller): string =>
		(`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim() ||
			caller.email) ??
		"";
	const getCallerTooltip = (caller: CampaignAssignedCaller): string =>
		caller.email ?? "";

	const cardSx = {
		borderColor: theme.palette.divider,
		borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
		boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
		transition: "box-shadow 0.2s ease",
		"&:hover": {
			boxShadow: "0px 4px 16px rgba(0,0,0,0.10)",
		},
	};

	const actionBtnSx = {
		width: "100%",
		minWidth: 0,
		height: 32,
		fontSize: { xs: "10px", sm: "11px" },
		whiteSpace: "nowrap",
		overflow: "hidden",
		px: { xs: 0.5, sm: 1 },
		"& .MuiButton-startIcon": {
			mr: { xs: 0.25, sm: 0.5 },
			"& svg": {
				fontSize: { xs: "12px !important", sm: "14px !important" },
			},
		},
		"& .MuiButton-endIcon": { ml: 0.25 },
		"& span": {
			whiteSpace: "nowrap",
			overflow: "hidden",
			textOverflow: "ellipsis",
		},
	};

	const assignedCallerCount = stats?.campaign?.assignedCallerCount ?? 0;
	const hasCallers = assignedCallerCount > 0;
	const leadCount = stats?.campaign?.leadCount ?? 0;

	return (
		<Stack spacing={theme.spacing(2.5)}>
			<Card variant="outlined" sx={cardSx}>
				<CardContent
					sx={{ p: { xs: theme.spacing(2), sm: theme.spacing(3) } }}
				>
					<Stack spacing={theme.spacing(1.5)}>
						<Stack
							direction="row"
							spacing={theme.spacing(1)}
							flexWrap="wrap"
						>
							<Chip
								label={stats?.campaign?.campaignType ?? "—"}
								size="small"
								sx={{
									bgcolor: alpha(
										theme.palette.primary.main,
										0.12
									),
									color: theme.palette.primary.main,
									fontWeight: theme.typography.h1.fontWeight,
									fontSize: theme.typography.body2.fontSize,
									borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
								}}
							/>
							<Chip
								label={
									isInactive
										? campaignStatusValues.Inactive
										: campaignStatusValues.Active
								}
								size="small"
								icon={
									<Box
										component="span"
										sx={{
											width: 7,
											height: 7,
											borderRadius: "50%",
											bgcolor: isInactive
												? theme.palette.text.disabled
												: theme.palette.success.main,
											ml: `${theme.spacing(1)} !important`,
										}}
									/>
								}
								sx={{
									bgcolor: isInactive
										? alpha(
												theme.palette.text.disabled,
												0.15
											)
										: alpha(
												theme.palette.success.main,
												0.12
											),
									color: isInactive
										? theme.palette.text.secondary
										: theme.palette.success.main,
									fontWeight: theme.typography.h1.fontWeight,
									fontSize: theme.typography.body2.fontSize,
									borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
								}}
							/>
						</Stack>

						<Typography variant="h4">
							{stats?.campaign?.campaignName ?? "—"}
						</Typography>

						<Typography variant="body2" color="text.secondary">
							{stats?.campaign?.campaignDescription ||
								"No description provided."}
						</Typography>

						<Stack
							direction={{ xs: "column", sm: "row" }}
							spacing={{
								xs: theme.spacing(0.75),
								sm: theme.spacing(2),
							}}
						>
							{stats?.campaign?.createdAt && (
								<Stack
									direction="row"
									alignItems="center"
									spacing={theme.spacing(0.75)}
								>
									<CalendarTodayIcon
										sx={{
											fontSize: 14,
											color: theme.palette.text.disabled,
										}}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
									>
										Created{" "}
										{formatDate(stats.campaign.createdAt)}
									</Typography>
								</Stack>
							)}
							{stats?.campaign?.bootcampCampaignMetaData
								?.dateOfCertification && (
								<Stack
									direction="row"
									alignItems="center"
									spacing={theme.spacing(0.75)}
								>
									<CalendarTodayIcon
										sx={{
											fontSize: 14,
											color: theme.palette.text.disabled,
										}}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
									>
										Bootcamp Certificate Distribution Date{" "}
										{formatDate(
											stats.campaign
												.bootcampCampaignMetaData
												.dateOfCertification
										)}
									</Typography>
								</Stack>
							)}
						</Stack>
					</Stack>
				</CardContent>
			</Card>

			{/* ── Assigned Callers / Total Leads / Reports ── */}
			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr",
						sm: "1fr 1fr",
						md: "1fr 1fr 1fr",
					},
					gap: theme.spacing(2),
				}}
			>
				<Card variant="outlined" sx={{ ...cardSx, height: "100%" }}>
					<CardContent
						sx={{
							p: theme.spacing(2.5),
							height: "100%",
							boxSizing: "border-box",
						}}
					>
						<Stack
							spacing={theme.spacing(2)}
							height="100%"
							justifyContent="flex-start"
						>
							<Stack
								direction="row"
								alignItems="center"
								justifyContent="space-between"
								spacing={theme.spacing(1)}
								sx={{ overflow: "hidden" }}
							>
								<Stack
									direction="row"
									alignItems="center"
									spacing={theme.spacing(1.5)}
									sx={{ minWidth: 0, flex: 1 }}
								>
									<Avatar
										sx={{
											bgcolor: alpha(
												theme.palette.primary.main,
												0.1
											),
											width: { xs: 36, sm: 44 },
											height: { xs: 36, sm: 44 },
											flexShrink: 0,
										}}
									>
										<PeopleAltIcon
											sx={{
												color: theme.palette.primary
													.main,
											}}
											fontSize="small"
										/>
									</Avatar>
									<Box sx={{ minWidth: 0 }}>
										<Typography
											variant="h6"
											component="p"
											sx={{
												lineHeight: 1.2,
												overflow: "hidden",
												textOverflow: "ellipsis",
												whiteSpace: "nowrap",
											}}
										>
											Assigned Callers
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												display: "block",
												overflow: "hidden",
												textOverflow: "ellipsis",
												whiteSpace: "nowrap",
											}}
										>
											Manage campaign team
										</Typography>
									</Box>
								</Stack>
								<Stack
									direction="row"
									alignItems="baseline"
									spacing={0.5}
									sx={{ flexShrink: 0 }}
								>
									<Typography
										variant="h4"
										component="p"
										sx={{ fontWeight: 700 }}
									>
										{assignedCallerCount}
									</Typography>
									<Typography
										variant="body2"
										color="text.secondary"
										sx={{ whiteSpace: "nowrap" }}
									>
										{assignedCallerCount === 1
											? "caller"
											: "callers"}
									</Typography>
								</Stack>
							</Stack>

							<Box
								sx={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr",
									gap: theme.spacing(1),
								}}
							>
								<Button
									size="small"
									variant="outlined"
									onClick={() => setCallerModalOpen(true)}
									disabled={!hasCallers}
									startIcon={<PeopleAltIcon />}
									sx={actionBtnSx}
								>
									View Callers
								</Button>
								<Button
									size="small"
									variant="contained"
									onClick={props.handleOpenEditCallers}
									startIcon={<PersonAddIcon />}
									sx={actionBtnSx}
								>
									Edit Caller
								</Button>
							</Box>
						</Stack>
					</CardContent>
				</Card>

				<Card variant="outlined" sx={{ ...cardSx, height: "100%" }}>
					<CardContent
						sx={{
							p: theme.spacing(2.5),
							height: "100%",
							boxSizing: "border-box",
						}}
					>
						<Stack
							spacing={theme.spacing(2)}
							height="100%"
							justifyContent="flex-start"
						>
							<Stack
								direction="row"
								alignItems="center"
								justifyContent="space-between"
								spacing={theme.spacing(1)}
								sx={{ overflow: "hidden" }}
							>
								<Stack
									direction="row"
									alignItems="center"
									spacing={theme.spacing(1.5)}
									sx={{ minWidth: 0, flex: 1 }}
								>
									<Avatar
										sx={{
											bgcolor: alpha(
												theme.palette.primary.main,
												0.1
											),
											width: { xs: 36, sm: 44 },
											height: { xs: 36, sm: 44 },
											flexShrink: 0,
										}}
									>
										<PeopleAltIcon
											sx={{
												color: theme.palette.primary
													.main,
											}}
											fontSize="small"
										/>
									</Avatar>
									<Box sx={{ minWidth: 0 }}>
										<Typography
											variant="h6"
											component="p"
											sx={{
												lineHeight: 1.2,
												overflow: "hidden",
												textOverflow: "ellipsis",
												whiteSpace: "nowrap",
											}}
										>
											Total Leads
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												display: "block",
												overflow: "hidden",
												textOverflow: "ellipsis",
												whiteSpace: "nowrap",
											}}
										>
											All campaign leads
										</Typography>
									</Box>
								</Stack>
								<Stack
									direction="row"
									alignItems="baseline"
									spacing={0.5}
									sx={{ flexShrink: 0 }}
								>
									<Typography
										variant="h4"
										component="p"
										sx={{ fontWeight: 700 }}
									>
										{leadCount}
									</Typography>
									<Typography
										variant="body2"
										color="text.secondary"
										sx={{ whiteSpace: "nowrap" }}
									>
										{leadCount === 1 ? "lead" : "leads"}
									</Typography>
								</Stack>
							</Stack>

							<Box
								sx={{
									display: "grid",
									gap: theme.spacing(1),
									gridTemplateColumns: isInactive
										? { xs: "1fr", sm: "1fr 1fr" }
										: { xs: "1fr", sm: "1fr 1fr 1fr" },
								}}
							>
								{!isInactive && (
									<Button
										variant={
											props.uploadColor === "warning"
												? "contained"
												: "outlined"
										}
										color={props.uploadColor}
										startIcon={<CloudUploadIcon />}
										onClick={() =>
											props.setUploadModalOpen(true)
										}
										disabled={props.uploadLoading}
										size="small"
										sx={actionBtnSx}
									>
										{props.uploadLabel}
									</Button>
								)}
								<Button
									variant="outlined"
									size="small"
									startIcon={<HistoryIcon />}
									onClick={() =>
										navigate(
											`/campaign/${id}/campaign-activity`
										)
									}
									sx={actionBtnSx}
								>
									Activity
								</Button>
								<Button
									variant="contained"
									size="small"
									startIcon={<PeopleIcon />}
									onClick={() =>
										navigate(`/campaign/${id}/leads`)
									}
									sx={actionBtnSx}
								>
									View Leads
								</Button>
							</Box>
						</Stack>
					</CardContent>
				</Card>

				<Card variant="outlined" sx={{ ...cardSx, height: "100%" }}>
					<CardContent
						sx={{
							p: theme.spacing(2.5),
							height: "100%",
							boxSizing: "border-box",
						}}
					>
						<Stack
							spacing={theme.spacing(2)}
							height="100%"
							justifyContent="flex-start"
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={theme.spacing(1.5)}
							>
								<Avatar
									sx={{
										bgcolor: alpha(
											theme.palette.warning.main,
											0.12
										),
										width: 44,
										height: 44,
									}}
								>
									<AssessmentIcon
										sx={{
											color: theme.palette.warning.dark,
										}}
										fontSize="small"
									/>
								</Avatar>
								<Box>
									<Typography
										variant="h6"
										component="p"
										sx={{ lineHeight: 1.2 }}
									>
										Reports
									</Typography>
									<Typography
										variant="caption"
										color="text.secondary"
									>
										Calling performance data
									</Typography>
								</Box>
							</Stack>

							<Button
								fullWidth
								variant="outlined"
								color="warning"
								startIcon={<OpenInNewIcon fontSize="inherit" />}
								onClick={() =>
									navigate(`/reports?campaignId=${id}`)
								}
								sx={{
									fontSize: "12px",
									borderColor: alpha(
										theme.palette.warning.main,
										0.5
									),
									color: theme.palette.warning.dark,
									"&:hover": {
										borderColor: theme.palette.warning.main,
										bgcolor: alpha(
											theme.palette.warning.main,
											0.06
										),
									},
								}}
							>
								View Reports
							</Button>
						</Stack>
					</CardContent>
				</Card>
			</Box>

			{/* ── Call Stats ── */}
			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr 1fr",
						md: "1fr 1fr 1fr 1fr",
					},
					gap: theme.spacing(2),
				}}
			>
				{[
					{
						icon: <PhoneIcon fontSize="small" />,
						value: stats?.callStats?.totalCalls ?? 0,
						label: "Total Calls",
						bg: alpha(theme.palette.primary.main, 0.08),
						iconBg: alpha(theme.palette.primary.main, 0.15),
						iconColor: theme.palette.primary.main,
					},
					{
						icon: <PhoneInTalkIcon fontSize="small" />,
						value: stats?.callStats?.connected ?? 0,
						label: "Connected",
						bg: alpha(theme.palette.success.main, 0.08),
						iconBg: theme.palette.success.light,
						iconColor: theme.palette.success.main,
					},
					{
						icon: <PhoneDisabledIcon fontSize="small" />,
						value: stats?.callStats?.notConnected ?? 0,
						label: "Not Connected",
						bg: alpha(theme.palette.error.main, 0.08),
						iconBg: theme.palette.error.light,
						iconColor: theme.palette.error.main,
					},
					{
						icon: <TrendingUpIcon fontSize="small" />,
						value: `${stats?.callStats?.connectRate ?? 0}%`,
						label: "Connect Rate",
						bg: alpha(theme.palette.warning.main, 0.08),
						iconBg: alpha(theme.palette.warning.main, 0.2),
						iconColor: theme.palette.warning.main,
					},
				].map((item, i) => (
					<Card
						key={i}
						variant="outlined"
						sx={{
							background: item.bg,
							border: "none",
							borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
							boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
						}}
					>
						<CardContent
							sx={{
								p: {
									xs: theme.spacing(2),
									sm: theme.spacing(2.5),
								},
							}}
						>
							<Avatar
								sx={{
									bgcolor: item.iconBg,
									width: 40,
									height: 40,
									mb: theme.spacing(1.5),
								}}
							>
								<Box
									sx={{
										color: item.iconColor,
										display: "flex",
									}}
								>
									{item.icon}
								</Box>
							</Avatar>
							<Typography variant="h3" component="p">
								{item.value}
							</Typography>
							<Typography
								variant="body2"
								color="text.secondary"
								sx={{
									fontWeight: theme.typography.h1.fontWeight,
								}}
							>
								{item.label}
							</Typography>
						</CardContent>
					</Card>
				))}
			</Box>

			{/* ── Top Performers ── */}
			{stats?.topPerformers && stats.topPerformers.length > 0 && (
				<Card variant="outlined" sx={cardSx}>
					<CardContent
						sx={{
							p: {
								xs: theme.spacing(1.5),
								sm: theme.spacing(2.5),
							},
						}}
					>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={theme.spacing(2.5)}
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={theme.spacing(1)}
							>
								<EmojiEventsIcon
									sx={{
										color: theme.palette.warning.main,
										fontSize: 20,
									}}
								/>
								<Typography variant="h6" component="p">
									Top Performers
								</Typography>
							</Stack>
							<Typography
								variant="caption"
								color="text.secondary"
							>
								Top {stats.topPerformers.length} callers
							</Typography>
						</Stack>

						<Box
							sx={{
								display: "grid",
								gridTemplateColumns: {
									xs: "28px 1fr 50px 80px",
									sm: "36px 1fr 70px 90px 100px 140px",
								},
								gap: theme.spacing(1),
								px: theme.spacing(1),
								mb: theme.spacing(1),
							}}
						>
							{[
								{ label: "RANK", hideMobile: false },
								{ label: "CALLER", hideMobile: false },
								{ label: "CALLS", hideMobile: false },
								{ label: "CONNECTED", hideMobile: true },
								{ label: "NOT CONN.", hideMobile: true },
								{ label: "CONNECT RATE", hideMobile: false },
							].map(({ label, hideMobile }) => (
								<Typography
									key={label}
									variant="caption"
									color="text.secondary"
									sx={{
										fontWeight:
											theme.typography.h1.fontWeight,
										letterSpacing: 0.5,
										display: hideMobile
											? { xs: "none", sm: "block" }
											: "block",
									}}
								>
									{label}
								</Typography>
							))}
						</Box>

						<Stack spacing={theme.spacing(1)}>
							{stats.topPerformers.map((perf, idx) => (
								<Box
									key={perf._id}
									sx={{
										display: "grid",
										gridTemplateColumns: {
											xs: "28px 1fr 50px 80px",
											sm: "36px 1fr 70px 90px 100px 140px",
										},
										gap: theme.spacing(1),
										alignItems: "center",
										bgcolor: alpha(
											theme.palette.primary.main,
											0.03
										),
										borderRadius: `${theme.shape.borderRadius as number}px`,
										px: {
											xs: theme.spacing(1),
											sm: theme.spacing(1.5),
										},
										py: theme.spacing(1),
									}}
								>
									<Box
										sx={{
											width: { xs: 20, sm: 24 },
											height: { xs: 20, sm: 24 },
											borderRadius: "50%",
											bgcolor: [
												theme.palette.warning.main,
												theme.palette.text.disabled,
												theme.palette.warning.dark,
												theme.palette.text.secondary,
												theme.palette.text.secondary,
											][idx],
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
										}}
									>
										<Typography
											sx={{
												color: theme.palette.background
													.paper,
												fontSize:
													theme.typography.body2
														.fontSize,
												fontWeight:
													theme.typography.h1
														.fontWeight,
												lineHeight: 1,
											}}
										>
											{idx + 1}
										</Typography>
									</Box>

									<Stack
										direction="row"
										alignItems="center"
										spacing={theme.spacing(1)}
										sx={{ minWidth: 0 }}
									>
										<Avatar
											src={fallbackImage({
												firstName:
													perf.caller.firstName ?? "",
												lastName:
													perf.caller.lastName ?? "",
											})}
											sx={{
												width: { xs: 24, sm: 28 },
												height: { xs: 24, sm: 28 },
												flexShrink: 0,
											}}
										/>
										<Box sx={{ minWidth: 0 }}>
											<Typography
												variant="body1"
												sx={{
													fontWeight:
														theme.typography.h1
															.fontWeight,
													lineHeight: 1.2,
													overflow: "hidden",
													textOverflow: "ellipsis",
													whiteSpace: "nowrap",
												}}
											>
												{`${perf.caller.firstName ?? ""} ${perf.caller.lastName ?? ""}`.trim()}
											</Typography>
											<Typography
												variant="body2"
												color="text.secondary"
												sx={{
													display: {
														xs: "none",
														sm: "block",
													},
													overflow: "hidden",
													textOverflow: "ellipsis",
													whiteSpace: "nowrap",
												}}
											>
												{perf.caller.email}
											</Typography>
										</Box>
									</Stack>

									<Typography
										variant="body2"
										sx={{
											fontWeight:
												theme.typography.h1.fontWeight,
										}}
									>
										{perf.calls}
									</Typography>

									<Typography
										variant="body2"
										sx={{
											fontWeight:
												theme.typography.h1.fontWeight,
											color: theme.palette.success.main,
											display: {
												xs: "none",
												sm: "block",
											},
										}}
									>
										{perf.connected}
									</Typography>

									<Typography
										variant="body2"
										sx={{
											fontWeight:
												theme.typography.h1.fontWeight,
											color: theme.palette.error.main,
											display: {
												xs: "none",
												sm: "block",
											},
										}}
									>
										{perf.notConnected}
									</Typography>

									<Stack
										direction="row"
										alignItems="center"
										spacing={theme.spacing(1)}
									>
										<LinearProgress
											variant="determinate"
											value={perf.connectRate}
											sx={{
												flex: 1,
												height: 6,
												borderRadius: `${theme.shape.borderRadius as number}px`,
												bgcolor: alpha(
													theme.palette.warning.main,
													0.15
												),
												"& .MuiLinearProgress-bar": {
													bgcolor:
														theme.palette.warning
															.main,
													borderRadius: `${theme.shape.borderRadius as number}px`,
												},
												display: {
													xs: "none",
													sm: "flex",
												},
											}}
										/>
										<Typography
											variant="caption"
											sx={{
												fontWeight:
													theme.typography.h1
														.fontWeight,
											}}
										>
											{perf.connectRate}%
										</Typography>
									</Stack>
								</Box>
							))}
						</Stack>
					</CardContent>
				</Card>
			)}

			{/* ── Hot / Warm / Cold ── */}
			{stats?.leadIntentBreakdown && (
				<Box
					sx={{
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
							md: "1fr 1fr 1fr",
						},
						gap: theme.spacing(2),
					}}
				>
					<IntentCard
						title="Hot Leads"
						subtitle="High intent — ready to convert"
						count={stats.leadIntentBreakdown.hot.count}
						percentage={stats.leadIntentBreakdown.hot.percentage}
						statuses={stats.leadIntentBreakdown.hot.statuses}
						color={theme.palette.error.main}
						bgColor={alpha(theme.palette.error.main, 0.06)}
						iconBg={theme.palette.error.light}
						icon={<WhatshotIcon fontSize="small" />}
					/>
					<IntentCard
						title="Warm Leads"
						subtitle="Engaged — need follow-up"
						count={stats.leadIntentBreakdown.warm.count}
						percentage={stats.leadIntentBreakdown.warm.percentage}
						statuses={stats.leadIntentBreakdown.warm.statuses}
						color={theme.palette.warning.main}
						bgColor={alpha(theme.palette.warning.main, 0.08)}
						iconBg={alpha(theme.palette.warning.main, 0.25)}
						icon={<TrendingUpIcon fontSize="small" />}
					/>
					<IntentCard
						title="Cold Leads"
						subtitle="Low intent or unreachable"
						count={stats.leadIntentBreakdown.cold.count}
						percentage={stats.leadIntentBreakdown.cold.percentage}
						statuses={stats.leadIntentBreakdown.cold.statuses}
						color={theme.palette.info.main}
						bgColor={alpha(theme.palette.info.main, 0.06)}
						iconBg={alpha(theme.palette.info.main, 0.18)}
						icon={<AcUnitIcon fontSize="small" />}
					/>
				</Box>
			)}

			{/* ── Leads by Stage ── */}
			{stats?.leadsByStage && (
				<Card variant="outlined" sx={cardSx}>
					<CardContent
						sx={{
							p: {
								xs: theme.spacing(1.5),
								sm: theme.spacing(2.5),
							},
						}}
					>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={theme.spacing(2)}
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={theme.spacing(1)}
							>
								<LayersIcon
									sx={{
										color: theme.palette.primary.main,
										fontSize: 20,
									}}
								/>
								<Typography variant="h6" component="p">
									Leads by Stage
								</Typography>
							</Stack>
							<Typography
								variant="caption"
								color="text.secondary"
							>
								{stats?.campaign?.leadCount ?? 0} total
							</Typography>
						</Stack>

						<Box
							sx={{
								display: "grid",
								gridTemplateColumns: {
									xs: "1fr",
									sm: "1fr 1fr 1fr",
								},
								gap: theme.spacing(2),
							}}
						>
							{stats.leadsByStage.map((stage, i) => (
								<Card
									key={stage.stage}
									variant="outlined"
									sx={{
										borderColor: theme.palette.divider,
										borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
									}}
								>
									<CardContent sx={{ p: theme.spacing(2) }}>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												fontWeight:
													theme.typography.h1
														.fontWeight,
												textTransform: "uppercase",
												letterSpacing: 0.5,
											}}
										>
											Stage {stage.stage}
										</Typography>

										<Typography
											variant="h5"
											component="p"
											sx={{
												mb: theme.spacing(0.25),
												mt: theme.spacing(0.5),
											}}
										>
											{STAGES[i]?.label}
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
										>
											{stage.description}
										</Typography>

										<Box sx={{ mt: theme.spacing(1.5) }}>
											<Stack
												direction="row"
												justifyContent="space-between"
												alignItems="baseline"
												mb={theme.spacing(0.5)}
											>
												<Typography
													variant="h4"
													component="p"
												>
													{stage.count}
												</Typography>
												<Typography
													variant="caption"
													color="text.secondary"
												>
													{stage.percentage}% of leads
												</Typography>
											</Stack>
											<LinearProgress
												variant="determinate"
												value={stage.percentage}
												sx={{
													height: 6,
													borderRadius: `${theme.shape.borderRadius as number}px`,
													bgcolor: alpha(
														STAGE_COLORS[i] ??
															STAGE_COLORS[0],
														0.15
													),
													"& .MuiLinearProgress-bar":
														{
															bgcolor:
																STAGE_COLORS[
																	i
																] ??
																STAGE_COLORS[0],
															borderRadius: `${theme.shape.borderRadius as number}px`,
														},
												}}
											/>
										</Box>
									</CardContent>
								</Card>
							))}
						</Box>
					</CardContent>
				</Card>
			)}

			{/* ── Modals ── */}
			<LeadUploadModal
				open={props.uploadModalOpen}
				onClose={() => props.setUploadModalOpen(false)}
				campaignId={id}
				onSuccess={props.handleUploadSuccess}
			/>

			<Dialog
				open={props.editCallersOpen}
				onClose={() => props.setEditCallersOpen(false)}
				fullWidth
				maxWidth="sm"
			>
				<DialogTitle
					sx={{ ...theme.typography.h5, p: theme.spacing(2.5) }}
				>
					Edit Assigned Callers
				</DialogTitle>
				<DialogContent
					sx={{ px: theme.spacing(2.5), pb: theme.spacing(1) }}
				>
					<Autocomplete
						multiple
						options={props.allCallers.filter(
							c => !props.selectedCallerIds.includes(c._id)
						)}
						loading={props.loadingCallers}
						disableCloseOnSelect
						filterSelectedOptions
						inputValue={props.callerSearchTerm}
						noOptionsText="No callers found"
						onClose={() => props.setCallerSearchTerm("")}
						value={props.allCallers.filter(c =>
							props.selectedCallerIds.includes(c._id)
						)}
						onInputChange={(_, value, reason) => {
							if (reason === "input" || reason === "clear")
								props.setCallerSearchTerm(value);
						}}
						onChange={(
							_,
							selectedCallers: CampaignAssignedCaller[]
						) =>
							props.setSelectedCallerIds(
								selectedCallers.map(c => c._id)
							)
						}
						getOptionLabel={option => getCallerLabel(option)}
						isOptionEqualToValue={(option, value) =>
							option._id === value._id
						}
						filterOptions={options => options}
						renderOption={(renderProps, option) => (
							<li {...renderProps} key={option._id}>
								<Tooltip
									title={getCallerTooltip(option)}
									placement="right"
								>
									<span>{getCallerLabel(option)}</span>
								</Tooltip>
							</li>
						)}
						renderTags={(value, getTagProps) =>
							value.map((option, index) => {
								const { key, ...tagProps } = getTagProps({
									index,
								});
								return (
									<Tooltip
										key={key}
										title={getCallerTooltip(option)}
										placement="top"
									>
										<span>
											<Chip
												{...tagProps}
												label={getCallerLabel(option)}
												size="small"
												sx={{
													borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
													fontSize:
														theme.typography.body2
															.fontSize,
												}}
											/>
										</span>
									</Tooltip>
								);
							})
						}
						renderInput={params => (
							<TextField
								{...params}
								label="Assigned Callers"
								placeholder="Search by name or email"
								helperText={
									props.loadingCallers
										? "Loading active callers..."
										: "Search and select active callers"
								}
							/>
						)}
						sx={{ mt: theme.spacing(1) }}
					/>
				</DialogContent>
				<DialogActions
					sx={{ px: theme.spacing(2.5), pb: theme.spacing(2) }}
				>
					<Button onClick={() => props.setEditCallersOpen(false)}>
						Cancel
					</Button>
					<Button
						variant="contained"
						disabled={props.savingCallers}
						onClick={props.handleSaveCallers}
					>
						{props.savingCallers ? "Saving..." : "Update"}
					</Button>
				</DialogActions>
			</Dialog>

			{stats?.campaign && (
				<CallerModal
					open={callerModalOpen}
					onClose={() => setCallerModalOpen(false)}
					campaign={stats.campaign as Campaign}
				/>
			)}
		</Stack>
	);
};

export default AdminCampaignDetails;
