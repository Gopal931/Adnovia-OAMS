import React from "react";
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
	IconButton,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Autocomplete,
	TextField,
	LinearProgress,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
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
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import CallerModal from "../Modals/CallerModal";
import LeadUploadModal from "../Modals/LeadUploadModal";
import type { CampaignAssignedCaller } from "../../types";
import { formatDate } from "../common/index.js";
import {
    campaignStatusValues,
    STAGES,
    STAGE_COLORS,
} from "../../constants";

import type {AdminStats, IntentCardProps} from "../../types/index.ts";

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
					mb={theme.spacing(2) }
				>
					<Avatar
						sx={{
							bgcolor: iconBg,
							width: 40,
							height: 40,
						}}
					>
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
										fontSize: theme.typography.body2.fontSize,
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
	const p = theme.palette;
	const sp = theme.spacing; 
	const typo = theme.typography;
	const radius = theme.shape.borderRadius as number; 

	const [callerModalOpen, setCallerModalOpen] = useState(false);

	const getCallerLabel = (caller: CampaignAssignedCaller): string =>
		(`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim() ||
			caller.email) ??
		"";
	const getCallerTooltip = (caller: CampaignAssignedCaller): string =>
		caller.email ?? "";

	const campaign = stats?.campaign;
	const isInactive = campaign?.campaignStatus === campaignStatusValues.Inactive;
	const callerCount = campaign?.assignedCallerCount ?? 0;
	const totalLeads = campaign?.leadCount ?? 0;
	const createdAt = campaign?.createdAt
		? formatDate(campaign.createdAt)
		: null;
	const bootcampDate = campaign?.bootcampCampaignMetaData?.dateOfCertification
		? formatDate(campaign.bootcampCampaignMetaData.dateOfCertification)
		: null;

	const getInitials = (first?: string, last?: string) =>
		`${(first?.[0] ?? "").toUpperCase()}${(last?.[0] ?? "").toUpperCase()}`;

	const rankColors = [
		p.warning.main,     
		p.text.disabled,    
		p.warning.dark,     
		p.text.secondary,   
		p.text.secondary,   
	];

	const callStatCards = [
		{
			icon: <PhoneIcon fontSize="small" />,
			value: stats?.callStats?.totalCalls ?? 0,
			label: "Total Calls",
			bg: alpha(p.primary.main, 0.08),
			iconBg: alpha(p.primary.main, 0.15),
			iconColor: p.primary.main,
		},
		{
			icon: <PhoneInTalkIcon fontSize="small" />,
			value: stats?.callStats?.connected ?? 0,
			label: "Connected",
			bg: alpha(p.success.main, 0.08),
			iconBg: p.success.light,
			iconColor: p.success.main,
		},
		{
			icon: <PhoneDisabledIcon fontSize="small" />,
			value: stats?.callStats?.notConnected ?? 0,
			label: "Not Connected",
			bg: alpha(p.error.main, 0.08),
			iconBg: p.error.light,
			iconColor: p.error.main,
		},
		{
			icon: <TrendingUpIcon fontSize="small" />,
			value: `${stats?.callStats?.connectRate ?? 0}%`,
			label: "Connect Rate",
			bg: alpha(p.warning.main, 0.08),
			iconBg: alpha(p.warning.main, 0.2),
			iconColor: p.warning.main,
		},
	];

	const performerHeaders = [
		{ label: "RANK", hideMobile: false },
		{ label: "CALLER", hideMobile: false },
		{ label: "CALLS", hideMobile: false },
		{ label: "CONNECTED", hideMobile: true },
		{ label: "NOT CONN.", hideMobile: true },
		{ label: "CONNECT RATE", hideMobile: false },
	];

	const cardSx = {
		borderColor: p.divider,
		borderRadius: `${radius + 2}px`,
		boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
	};

	return (
		<Stack spacing={sp(2.5)}>

			<Card variant="outlined" sx={cardSx}>
				<CardContent sx={{ p: { xs: sp(2), sm: sp(3) } }}>
					<Stack spacing={sp(1.5)}>
						<Stack direction="row" spacing={sp(1)} flexWrap="wrap">
							<Chip
								label={campaign?.campaignType ?? "—"}
								size="small"
								sx={{
									bgcolor: alpha(p.primary.main, 0.12),
									color: p.primary.main,
									fontWeight: typo.h1.fontWeight ,
									fontSize: typo.body2.fontSize ,
									borderRadius: `${radius - 2}px`,
								}}
							/>
							<Chip
								label={isInactive ? campaignStatusValues.Inactive :campaignStatusValues.Active}
								size="small"
								icon={
									<Box
										component="span"
										sx={{
											width: 7,
											height: 7,
											borderRadius: "50%",
											bgcolor: isInactive
												? p.text.disabled
												: p.success.main,
											ml: `${sp(1)} !important`,
										}}
									/>
								}
								sx={{
									bgcolor: isInactive
										? alpha(p.text.disabled, 0.15)
										: alpha(p.success.main, 0.12),
									color: isInactive
										? p.text.secondary
										: p.success.main,
									fontWeight: typo.h1.fontWeight,
									fontSize: typo.body2.fontSize,
									borderRadius: `${radius - 2}px`,
								}}
							/>
						</Stack>

						<Typography variant="h4">
							{campaign?.campaignName ?? "—"}
						</Typography>

						<Typography variant="body2" color="text.secondary">
							{campaign?.campaignDescription ||
								"No description provided."}
						</Typography>

						<Stack
							direction={{ xs: "column", sm: "row" }}
							spacing={{ xs: sp(0.75), sm: sp(2) }}
						>
							{createdAt && (
								<Stack
									direction="row"
									alignItems="center"
									spacing={sp(0.75)}
								>
									<CalendarTodayIcon
										sx={{
											fontSize: 14,
											color: p.text.disabled,
										}}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
									>
										Created {createdAt}
									</Typography>
								</Stack>
							)}
							{bootcampDate && (
								<Stack
									direction="row"
									alignItems="center"
									spacing={sp(0.75)}
								>
									<CalendarTodayIcon
										sx={{
											fontSize: 14,
											color: p.text.disabled,
										}}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
									>
										Bootcamp {bootcampDate}
									</Typography>
								</Stack>
							)}
						</Stack>
					</Stack>
				</CardContent>
			</Card>

			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr",
						sm: "1fr 1fr",
						md: "1fr 1fr 1fr",
					},
					gap: sp(2),
				}}
			>
				<Card variant="outlined" sx={cardSx}>
					<CardContent sx={{ p: sp(2.5) }}>
						<Stack spacing={sp(1.5)}>
							<Stack
								direction="row"
								alignItems="center"
								spacing={sp(1.5)}
							>
								<Avatar
									sx={{
										bgcolor: alpha(p.primary.main, 0.1),
										width: 40,
										height: 40,
									}}
								>
									<PeopleAltIcon
										sx={{ color: p.primary.main }}
										fontSize="small"
									/>
								</Avatar>
								<Box>
									<Typography variant="h6" component="p">
										Assigned Callers
									</Typography>
									<Typography
										variant="body2"
										color="text.secondary"
									>
										{callerCount} caller
										{callerCount !== 1 ? "s" : ""} assigned
									</Typography>
								</Box>
							</Stack>
							<Stack
								direction="row"
								alignItems="center"
								spacing={sp(1)}
							>
								<Button
									size="small"
									variant="outlined"
									fullWidth
									onClick={() => setCallerModalOpen(true)}
									disabled={callerCount === 0}
								>
									Show Callers
								</Button>
								<IconButton
									size="small"
									onClick={props.handleOpenEditCallers}
								>
									<EditIcon fontSize="small" />
								</IconButton>
							</Stack>
						</Stack>
					</CardContent>
				</Card>

				{/* Total Leads */}
				<Card variant="outlined" sx={cardSx}>
					<CardContent sx={{ p: sp(2.5) }}>
						<Stack
							direction="row"
							alignItems="center"
							spacing={sp(2)}
							mb={sp(2)}
						>
							<Avatar
								sx={{
									bgcolor: alpha(p.primary.main, 0.1),
									width: 44,
									height: 44,
								}}
							>
								<PeopleAltIcon
									sx={{ color: p.primary.main }}
									fontSize="small"
								/>
							</Avatar>
							<Box>
								<Typography variant="h3" component="p">
									{totalLeads}
								</Typography>
								<Typography
									variant="body2"
									color="text.secondary"
								>
									Total Leads
								</Typography>
							</Box>
						</Stack>
						<Stack direction="row" flexWrap="wrap" gap={sp(1)}>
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
								>
									{props.uploadLabel}
								</Button>
							)}
							<Button
								variant="contained"
								size="small"
								onClick={() =>
									navigate(`/campaign/${id}/leads`)
								}
							>
								View Leads
							</Button>
							<Button
								variant="outlined"
								size="small"
								startIcon={<HistoryIcon />}
								onClick={() =>
									navigate(
										`/campaign/${id}/campaign-activity`
									)
								}
							>
								Activity
							</Button>
						</Stack>
					</CardContent>
				</Card>

				<Card variant="outlined" sx={cardSx}>
					<CardContent
						sx={{
							display: "flex",
							alignItems: "center",
							gap: sp(2),
							p: sp(2.5),
							height: "100%",
							boxSizing: "border-box",
						}}
					>
						<Avatar
							sx={{
								bgcolor: alpha(p.warning.main, 0.12),
								width: 44,
								height: 44,
							}}
						>
							<ArrowDownwardIcon
								sx={{ color: p.warning.dark }}
								fontSize="small"
							/>
						</Avatar>
						<Box sx={{ flex: 1 }}>
							<Typography variant="h6" component="p">
								Reports
							</Typography>
							<Typography
								variant="body2"
								color="text.secondary"
							>
								Download calling reports
							</Typography>
						</Box>
						<Button
							variant="outlined"
							onClick={() =>
								navigate(`/reports?campaignId=${id}`)
							}
						>
							View Reports
						</Button>
					</CardContent>
				</Card>
			</Box>

			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr 1fr",
						md: "1fr 1fr 1fr 1fr",
					},
					gap: sp(2),
				}}
			>
				{callStatCards.map((item, i) => (
					<Card
						key={i}
						variant="outlined"
						sx={{
							background: item.bg,
							border: "none",
							borderRadius: `${radius + 2}px`,
							boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
						}}
					>
						<CardContent sx={{ p: { xs: sp(2), sm: sp(2.5) } }}>
							<Avatar
								sx={{
									bgcolor: item.iconBg,
									width: 40,
									height: 40,
									mb: sp(1.5),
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
								sx={{ fontWeight: typo.h1.fontWeight }}
							>
								{item.label}
							</Typography>
						</CardContent>
					</Card>
				))}
			</Box>

			{stats?.topPerformers && stats.topPerformers.length > 0 && (
				<Card variant="outlined" sx={cardSx}>
					<CardContent sx={{ p: { xs: sp(1.5), sm: sp(2.5) } }}>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={sp(2.5)}
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={sp(1)}
							>
								<EmojiEventsIcon
									sx={{ color: p.warning.main, fontSize: 20 }}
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
								gap: sp(1),
								px: sp(1),
								mb: sp(1),
							}}
						>
							{performerHeaders.map(({ label, hideMobile }) => (
								<Typography
									key={label}
									variant="caption"
									color="text.secondary"
									sx={{
										fontWeight: typo.h1.fontWeight ,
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

						<Stack spacing={sp(1)}>
							{stats.topPerformers.map((perf, idx) => {
								const name =
									`${perf.caller.firstName ?? ""} ${perf.caller.lastName ?? ""}`.trim();
								return (
									<Box
										key={perf._id}
										sx={{
											display: "grid",
											gridTemplateColumns: {
												xs: "28px 1fr 50px 80px",
												sm: "36px 1fr 70px 90px 100px 140px",
											},
											gap: sp(1),
											alignItems: "center",
											bgcolor: alpha(p.primary.main, 0.03),
											borderRadius: `${radius}px`,
											px: { xs: sp(1), sm: sp(1.5) },
											py: sp(1),
										}}
									>
										<Box
											sx={{
												width: { xs: 20, sm: 24 },
												height: { xs: 20, sm: 24 },
												borderRadius: "50%",
												bgcolor: rankColors[idx],
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
											}}
										>
											<Typography
												sx={{
													color: p.background.paper,
													fontSize: typo.body2.fontSize,
													fontWeight: typo.h1.fontWeight,
													lineHeight: 1,
												}}
											>
												{idx + 1}
											</Typography>
										</Box>
										<Stack
											direction="row"
											alignItems="center"
											spacing={sp(1)}
											sx={{ minWidth: 0 }}
										>
											<Avatar
												sx={{
													width: { xs: 24, sm: 28 },
													height: { xs: 24, sm: 28 },
													bgcolor: alpha(
														p.primary.main,
														0.12
													),
													color: p.primary.main,
													fontSize: typo.body2.fontSize,
													fontWeight: typo.h1.fontWeight,
													flexShrink: 0,
												}}
											>
												{getInitials(
													perf.caller.firstName,
													perf.caller.lastName
												)}
											</Avatar>
											<Box sx={{ minWidth: 0 }}>
												<Typography
													variant="body1"
													sx={{
														fontWeight: typo.h1.fontWeight,
														lineHeight: 1.2,
														overflow: "hidden",
														textOverflow: "ellipsis",
														whiteSpace: "nowrap",
													}}
												>
													{name}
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
											sx={{ fontWeight: typo.h1.fontWeight }}
										>
											{perf.calls}
										</Typography>

									
										<Typography
											variant="body2"
											sx={{
												fontWeight: typo.h1.fontWeight,
												color: p.success.main,
												display: { xs: "none", sm: "block" },
											}}
										>
											{perf.connected}
										</Typography>

										<Typography
											variant="body2"
											sx={{
												fontWeight: typo.h1.fontWeight,
												color: p.error.main,
												display: { xs: "none", sm: "block" },
											}}
										>
											{perf.notConnected}
										</Typography>

										<Stack
											direction="row"
											alignItems="center"
											spacing={sp(1)}
										>
											<LinearProgress
												variant="determinate"
												value={perf.connectRate}
												sx={{
													flex: 1,
													height: 6,
													borderRadius: `${radius}px`,
													bgcolor: alpha(
														p.warning.main,
														0.15
													),
													"& .MuiLinearProgress-bar": {
														bgcolor: p.warning.main,
														borderRadius: `${radius}px`,
													},
													display: {
														xs: "none",
														sm: "flex",
													},
												}}
											/>
											<Typography
												variant="caption"
												sx={{ fontWeight: typo.h1.fontWeight }}
											>
												{perf.connectRate}%
											</Typography>
										</Stack>
									</Box>
								);
							})}
						</Stack>
					</CardContent>
				</Card>
			)}

			{stats?.leadIntentBreakdown && (
				<Box
					sx={{
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
							md: "1fr 1fr 1fr",
						},
						gap: sp(2),
					}}
				>
					<IntentCard
						title="Hot Leads"
						subtitle="High intent — ready to convert"
						count={stats.leadIntentBreakdown.hot.count}
						percentage={stats.leadIntentBreakdown.hot.percentage}
						statuses={stats.leadIntentBreakdown.hot.statuses}
						color={p.error.main}
						bgColor={alpha(p.error.main, 0.06)}
						iconBg={p.error.light}
						icon={<WhatshotIcon fontSize="small" />}
					/>
					<IntentCard
						title="Warm Leads"
						subtitle="Engaged — need follow-up"
						count={stats.leadIntentBreakdown.warm.count}
						percentage={stats.leadIntentBreakdown.warm.percentage}
						statuses={stats.leadIntentBreakdown.warm.statuses}
						color={p.warning.main}
						bgColor={alpha(p.warning.main, 0.08)}
						iconBg={alpha(p.warning.main, 0.25)}
						icon={<TrendingUpIcon fontSize="small" />}
					/>
					<IntentCard
						title="Cold Leads"
						subtitle="Low intent or unreachable"
						count={stats.leadIntentBreakdown.cold.count}
						percentage={stats.leadIntentBreakdown.cold.percentage}
						statuses={stats.leadIntentBreakdown.cold.statuses}
						color={p.info.main}
						bgColor={alpha(p.info.main, 0.06)}
						iconBg={alpha(p.info.main, 0.18)}
						icon={<AcUnitIcon fontSize="small" />}
					/>
				</Box>
			)}
			{stats?.leadsByStage && (
				<Card variant="outlined" sx={cardSx}>
					<CardContent sx={{ p: { xs: sp(1.5), sm: sp(2.5) } }}>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={sp(2)}
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={sp(1)}
							>
								<LayersIcon
									sx={{ color: p.primary.main, fontSize: 20 }}
								/>
								<Typography variant="h6" component="p">
									Leads by Stage
								</Typography>
							</Stack>
							<Typography
								variant="caption"
								color="text.secondary"
							>
								{totalLeads} total
							</Typography>
						</Stack>

						<Box
							sx={{
								display: "grid",
								gridTemplateColumns: {
									xs: "1fr",
									sm: "1fr 1fr 1fr",
								},
								gap: sp(2),
							}}
						>
							{stats.leadsByStage.map((stage, i) => {
								const color = STAGE_COLORS[i] ?? STAGE_COLORS[0];          
								return (
									<Card
										key={stage.stage}
										variant="outlined"
										sx={{
											borderColor: p.divider,
											borderRadius: `${radius + 2}px`,
										}}
									>
										<CardContent sx={{ p: sp(2) }}>
											<Stack
												direction="row"
												alignItems="center"
												justifyContent="space-between"
												mb={sp(0.5)}
											>
												<Typography
													variant="caption"
													color="text.secondary"
													sx={{
														fontWeight:
															typo.h1.fontWeight,
														textTransform:
															"uppercase",
														letterSpacing: 0.5,
													}}
												>
													Stage {stage.stage}
												</Typography>
												<Avatar
													sx={{
														width: 26,
														height: 26,
														bgcolor: alpha(color, 0.15),
														color,
														fontSize: typo.body2.fontSize,
														fontWeight:
															typo.h1.fontWeight,
													}}
												>
													{stage.count}
												</Avatar>
											</Stack>

											<Typography
												variant="h5"
												component="p"
												sx={{ mb: sp(0.25) }}
											>
												{STAGES[i].label}
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
											>
												{stage.description}
											</Typography>

											<Box sx={{ mt: sp(1.5) }}>
												<Stack
													direction="row"
													justifyContent="space-between"
													alignItems="baseline"
													mb={sp(0.5)}
												>
												
													<Typography variant="h4" component="p">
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
														borderRadius: `${radius}px`,
														bgcolor: alpha(color, 0.15),
														"& .MuiLinearProgress-bar": {
															bgcolor: color,
															borderRadius: `${radius}px`,
														},
													}}
												/>
											</Box>
										</CardContent>
									</Card>
								);
							})}
						</Box>
					</CardContent>
				</Card>
			)}

			{/* Modals */}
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
					sx={{
						...typo.h5,
						p: sp(2.5),
					}}
				>
					Edit Assigned Callers
				</DialogTitle>
				<DialogContent sx={{ px: sp(2.5), pb: sp(1) }}>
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
													borderRadius: `${radius - 2}px`,
													fontSize: typo.body2.fontSize,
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
						sx={{ mt: sp(1) }}
					/>
				</DialogContent>
				<DialogActions sx={{ px: sp(2.5), pb: sp(2) }}>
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

			{campaign && (
				<CallerModal
					open={callerModalOpen}
					onClose={() => setCallerModalOpen(false)}
					campaign={campaign as any}
				/>
			)}
		</Stack>
	);
};

export default AdminCampaignDetails;