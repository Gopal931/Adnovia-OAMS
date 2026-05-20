import type { NavigateFunction } from "react-router-dom";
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
} from "@mui/material";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PhoneInTalkIcon from "@mui/icons-material/PhoneInTalk";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PhoneDisabledIcon from "@mui/icons-material/PhoneDisabled";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import { formatDate } from "../common/index.js";
import { campaignStatusValues } from "../../constants";
import type { CallerStats, StatCardProps } from "../../types/index.js";

interface CallerProps {
	id: string;
	navigate: NavigateFunction;
	stats: CallerStats | null;
}

const StatCard = ({
	icon,
	value,
	label,
	subLabel,
	bgColor,
	iconBg,
	iconColor,
}: StatCardProps) => {
	const theme = useTheme();

	return (
		<Card
			variant="outlined"
			sx={{
				background: bgColor,
				border: "none",
				height: "100%",
				borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
				boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
			}}
		>
			<CardContent
				sx={{ p: { xs: theme.spacing(2), sm: theme.spacing(3) } }}
			>
				<Avatar
					sx={{
						bgcolor: iconBg,
						width: 40,
						height: 40,
						mb: theme.spacing(1.5),
					}}
				>
					<Box sx={{ color: iconColor, display: "flex" }}>{icon}</Box>
				</Avatar>

				<Typography
					variant="h4"
					component="p"
					sx={{ mb: theme.spacing(0.5) }}
				>
					{value}
				</Typography>

				<Typography
					variant="body2"
					sx={{
						fontWeight: theme.typography.h1.fontWeight,
						mb: theme.spacing(0.25),
					}}
				>
					{label}
				</Typography>

				<Typography variant="caption" color="text.secondary">
					{subLabel}
				</Typography>
			</CardContent>
		</Card>
	);
};

const CallerCampaignDetails = ({ id, navigate, stats }: CallerProps) => {
	const theme = useTheme();

	const isInactive =
		stats?.campaign?.campaignStatus === campaignStatusValues.Inactive;

	const createdAt = stats?.campaign?.createdAt
		? formatDate(stats.campaign.createdAt)
		: null;

	const bootcampDate = stats?.campaign?.bootcampCampaignMetaData
		?.dateOfCertification
		? formatDate(
				stats.campaign.bootcampCampaignMetaData.dateOfCertification
			)
		: null;

	const cardSx = {
		borderColor: theme.palette.divider,
		borderRadius: `${(theme.shape.borderRadius as number) + 2}px`,
		boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
	};

	const chipSx = (active: boolean) => ({
		bgcolor: active
			? alpha(theme.palette.success.main, 0.12)
			: alpha(theme.palette.text.disabled, 0.15),
		color: active
			? theme.palette.success.main
			: theme.palette.text.secondary,
		fontWeight: theme.typography.h1.fontWeight,
		fontSize: theme.typography.body2.fontSize,
		borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
	});

	const statCards: StatCardProps[] = [
		{
			icon: <PeopleIcon fontSize="small" />,
			value: stats?.campaign?.assignedLeadCount ?? 0,
			label: "Total Leads",
			subLabel: "All-time",
			bgColor: alpha(theme.palette.primary.main, 0.08),
			iconBg: alpha(theme.palette.primary.main, 0.15),
			iconColor: theme.palette.primary.main,
		},
		{
			icon: <PersonAddIcon fontSize="small" />,
			value: stats?.newLeads ?? 0,
			label: "New Leads",
			subLabel: "Recently added",
			bgColor: alpha(theme.palette.success.main, 0.08),
			iconBg: theme.palette.success.light,
			iconColor: theme.palette.success.main,
		},
		{
			icon: <PhoneInTalkIcon fontSize="small" />,
			value: stats?.contactedLeads ?? 0,
			label: "Contacted Leads",
			subLabel: "Reached out",
			bgColor: alpha(theme.palette.info.main, 0.06),
			iconBg: alpha(theme.palette.info.main, 0.18),
			iconColor: theme.palette.info.main,
		},
		{
			icon: <AccessTimeIcon fontSize="small" />,
			value: stats?.followUpPending ?? 0,
			label: "Follow-up Pending",
			subLabel: "Action required",
			bgColor: alpha(theme.palette.warning.main, 0.08),
			iconBg: alpha(theme.palette.warning.main, 0.22),
			iconColor: theme.palette.warning.main,
		},
	];

	return (
		<Stack spacing={theme.spacing(2.5)}>
			<Card variant="outlined" sx={cardSx}>
				<CardContent
					sx={{ p: { xs: theme.spacing(2), sm: theme.spacing(3) } }}
				>
					<Stack spacing={theme.spacing(1.5)}>
						<Stack
							direction="row"
							justifyContent="space-between"
							alignItems="flex-start"
							gap={theme.spacing(1)}
						>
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
										fontWeight:
											theme.typography.h1.fontWeight,
										fontSize:
											theme.typography.body2.fontSize,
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
													? theme.palette.text
															.disabled
													: theme.palette.success
															.main,
												ml: `${theme.spacing(1)} !important`,
											}}
										/>
									}
									sx={chipSx(!isInactive)}
								/>
							</Stack>
							<Button
								variant="contained"
								startIcon={<RemoveRedEyeIcon />}
								onClick={() =>
									navigate(`/campaign/${id}/leads`)
								}
								sx={{
									fontWeight: theme.typography.h1.fontWeight,
									px: theme.spacing(3),
									py: theme.spacing(1.2),
									whiteSpace: "nowrap",
									borderRadius: `${theme.shape.borderRadius as number}px`,
									flexShrink: 0,
									display: { xs: "none", sm: "flex" },
								}}
							>
								View Leads
							</Button>
						</Stack>

						{/* Title */}
						<Typography variant="h4" color="text.primary">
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
							{createdAt && (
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
										Created {createdAt}
									</Typography>
								</Stack>
							)}
							{bootcampDate && (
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
										Bootcamp Certificate Distribution Date
										{bootcampDate}
									</Typography>
								</Stack>
							)}
						</Stack>
						<Button
							variant="contained"
							startIcon={<RemoveRedEyeIcon />}
							onClick={() => navigate(`/campaign/${id}/leads`)}
							fullWidth
							sx={{
								fontWeight: theme.typography.h1.fontWeight,
								borderRadius: `${theme.shape.borderRadius as number}px`,
								display: { xs: "flex", sm: "none" },
							}}
						>
							View Leads
						</Button>
					</Stack>
				</CardContent>
			</Card>

			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr 1fr",
						sm: "1fr 1fr 1fr",
						md: "repeat(5, 1fr)",
					},
					gap: { xs: theme.spacing(1.5), sm: theme.spacing(2) },
				}}
			>
				{statCards.map((stat, idx) => (
					<StatCard key={idx} {...stat} />
				))}
				<StatCard
					icon={<PhoneDisabledIcon fontSize="small" />}
					value={stats?.notConnectedLeads ?? 0}
					label="Not Connected Leads"
					subLabel="Unable to reach"
					bgColor={alpha(theme.palette.error.main, 0.06)}
					iconBg={theme.palette.error.light}
					iconColor={theme.palette.error.main}
				/>
			</Box>
		</Stack>
	);
};

export default CallerCampaignDetails;
