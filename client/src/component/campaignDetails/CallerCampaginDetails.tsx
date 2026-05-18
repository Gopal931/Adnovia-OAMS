import React from "react";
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
import type { CallerStats, StatCardProps } from '../../types/index.js';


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
	const typo = theme.typography;
	const sp = theme.spacing;
	const radius = theme.shape.borderRadius as number;

	return (
		<Card
			variant="outlined"
			sx={{
				background: bgColor,
				border: "none",
				height: "100%",
				borderRadius: `${radius + 2}px`,
				boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
			}}
		>
			<CardContent sx={{ p: { xs: sp(2), sm: sp(3) } }}>
				<Avatar
					sx={{
						bgcolor: iconBg,
						width: 40,
						height: 40,
						mb: sp(1.5),
					}}
				>
					<Box sx={{ color: iconColor, display: "flex" }}>{icon}</Box>
				</Avatar>

				<Typography
					variant="h4"
					component="p"
					sx={{ mb: sp(0.5) }}
				>
					{value}
				</Typography>

				<Typography
					variant="body2"
					sx={{
						fontWeight: typo.h1.fontWeight,
						mb: sp(0.25),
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
	const p = theme.palette;
	const sp = theme.spacing;
	const typo = theme.typography;
	const radius = theme.shape.borderRadius as number;

	const campaign = stats?.campaign;
	const isInactive = campaign?.campaignStatus === campaignStatusValues.Inactive;
	const createdAt = campaign?.createdAt
		? formatDate(campaign.createdAt)
		: null;
	const bootcampDate =
		campaign?.bootcampCampaignMetaData?.dateOfCertification
			? formatDate(
					campaign.bootcampCampaignMetaData.dateOfCertification
			  )
			: null;
	const totalLeads = campaign?.assignedLeadCount ?? 0;

	// Shared card sx
	const cardSx = {
		borderColor: p.divider,
		borderRadius: `${radius + 2}px`,
		boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
	};

	// Chip sx factory
	const chipSx = (active: boolean) => ({
		bgcolor: active
			? alpha(p.success.main, 0.12)
			: alpha(p.text.disabled, 0.15),
		color: active ? p.success.main : p.text.secondary,
		fontWeight: typo.h1.fontWeight ,
		fontSize: typo.body2.fontSize ,
		borderRadius: `${radius - 2}px`,
	});

	const statCards: StatCardProps[] = [
		{
			icon: <PeopleIcon fontSize="small" />,
			value: totalLeads,
			label: "Total Leads",
			subLabel: "All-time",
			bgColor: alpha(p.primary.main, 0.08),
			iconBg: alpha(p.primary.main, 0.15),
			iconColor: p.primary.main,
		},
		{
			icon: <PersonAddIcon fontSize="small" />,
			value: stats?.newLeads ?? 0,
			label: "New Leads",
			subLabel: "Recently added",
			bgColor: alpha(p.success.main, 0.08),
			iconBg: p.success.light,
			iconColor: p.success.main,
		},
		{
			icon: <PhoneInTalkIcon fontSize="small" />,
			value: stats?.contactedLeads ?? 0,
			label: "Contacted Leads",
			subLabel: "Reached out",
			bgColor: alpha(p.info.main, 0.06),
			iconBg: alpha(p.info.main, 0.18),
			iconColor: p.info.main,
		},
		{
			icon: <AccessTimeIcon fontSize="small" />,
			value: stats?.followUpPending ?? 0,
			label: "Follow-up Pending",
			subLabel: "Action required",
			bgColor: alpha(p.warning.main, 0.08),
			iconBg: alpha(p.warning.main, 0.22),
			iconColor: p.warning.main,
		},
	];

	return (
		<Stack spacing={sp(2.5)}>

			<Card variant="outlined" sx={cardSx}>
				<CardContent sx={{ p: { xs: sp(2), sm: sp(3) } }}>
					<Stack spacing={sp(1.5)}>

						{/* Chips + desktop button row */}
						<Stack
							direction="row"
							justifyContent="space-between"
							alignItems="flex-start"
							gap={sp(1)}
						>
							<Stack
								direction="row"
								spacing={sp(1)}
								flexWrap="wrap"
							>
								<Chip
									label={campaign?.campaignType ?? "—"}
									size="small"
									sx={{
										bgcolor: alpha(p.primary.main, 0.12),
										color: p.primary.main,
										fontWeight: typo.h1.fontWeight,
										fontSize: typo.body2.fontSize,
										borderRadius: `${radius - 2}px`,
									}}
								/>
								<Chip
									label={isInactive ? campaignStatusValues.Inactive : campaignStatusValues.Active}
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
									sx={chipSx(!isInactive)}
								/>
							</Stack>

							{/* Desktop-only button */}
							<Button
								variant="contained"
								startIcon={<RemoveRedEyeIcon />}
								onClick={() =>
									navigate(`/campaign/${id}/leads`)
								}
								sx={{
									fontWeight: typo.h1.fontWeight,
									px: sp(3),
									py: sp(1.2),
									whiteSpace: "nowrap",
									borderRadius: `${radius}px`,
									flexShrink: 0,
									display: { xs: "none", sm: "flex" },
								}}
							>
								View Leads
							</Button>
						</Stack>

						<Typography variant="h4" color="text.primary">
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

						<Button
							variant="contained"
							startIcon={<RemoveRedEyeIcon />}
							onClick={() => navigate(`/campaign/${id}/leads`)}
							fullWidth
							sx={{
								fontWeight: typo.h1.fontWeight,
								borderRadius: `${radius}px`,
								display: { xs: "flex", sm: "none" },
							}}
						>
							View Leads
						</Button>
					</Stack>
				</CardContent>
			</Card>

			{/*  Stat Cards Grid  */}
			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: {
						xs: "1fr 1fr",
						sm: "1fr 1fr 1fr",
						md: "repeat(5, 1fr)",
					},
					gap: { xs: sp(1.5), sm: sp(2) },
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
					bgColor={alpha(p.error.main, 0.06)}
					iconBg={p.error.light}
					iconColor={p.error.main}
				/>
			</Box>
		</Stack>
	);
};

export default CallerCampaignDetails;