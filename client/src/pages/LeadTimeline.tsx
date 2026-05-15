import React, {
	useEffect,
	useState,
	useCallback,
	useMemo,
	type ElementType,
	type ReactNode,
} from "react";
import { useParams } from "react-router-dom";
import {
	Box,
	Stack,
	Typography,
	IconButton,
	Chip,
	CircularProgress,
	Collapse,
	Avatar,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	TextField,
	Button,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PhoneCallbackIcon from "@mui/icons-material/PhoneCallback";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import apiClient from "../config/axios";
import {
	leadActivityActions,
	activityLogActions,
	MONTH_NAMES,
	TOPBAR_HEIGHT,
	FIELD_LABELS,
	callingStatusNumToStr,
} from "../constants/index";
import { theme } from "../theme";
import { useNotification } from "../contexts/NotificationContext";
import {
	getErrorMessage,
	formatDate,
	getTodayDate,
} from "../component/common/index";
import { fallbackImage } from "../utils/index";
import FieldDiffRow from "../component/Activity/FieldDiffRow";
import LeadCard from "../component/Activity/LeadCard";
import UploadSummaryBar from "../component/Activity/UploadSummaryBar";
import type { ChangedField, TimelineItem, LeadInfo } from "../types/index";
import { usePageFilters } from "../hooks/usePageFilters";

const getMonthLabel = (year: number, month: number) =>
	`${MONTH_NAMES[month - 1]} ${year}`;

const LEAD_ACTION_CONFIG: Record<
	number,
	{ color: string; Icon: ElementType; label: string }
> = {
	[leadActivityActions.LEAD_UPLOADED]: {
		color: "#059669",
		Icon: CloudUploadOutlinedIcon,
		label: "Leads Uploaded",
	},
	[leadActivityActions.LEAD_UPDATED]: {
		color: "#7c3aed",
		Icon: EditNoteOutlinedIcon,
		label: "Lead Updated",
	},
	[leadActivityActions.LEAD_MOVED]: {
		color: "#2563eb",
		Icon: SwapVertOutlinedIcon,
		label: "Moved to Campaign",
	},
	[leadActivityActions.LEAD_GLOBALLY_DELETED]: {
		color: "#dc2626",
		Icon: DeleteOutlineIcon,
		label: "Globally Deleted",
	},
};

const CAMPAIGN_ACTION_CONFIG: Record<
	number,
	{ color: string; Icon: ElementType; label: string }
> = {
	[activityLogActions.LEAD_BATCH_UPLOADED]: {
		color: "#059669",
		Icon: CloudUploadOutlinedIcon,
		label: "Leads Uploaded",
	},
	[activityLogActions.LEAD_UPDATED]: {
		color: "#7c3aed",
		Icon: EditNoteOutlinedIcon,
		label: "Campaign Fields Updated",
	},
	[activityLogActions.CALL_LOG_ADDED]: {
		color: "#059669",
		Icon: PhoneCallbackIcon,
		label: "Call Log Added",
	},
	[activityLogActions.LEAD_CALLER_ASSIGNED]: {
		color: "#ea580c",
		Icon: PersonAddOutlinedIcon,
		label: "Caller Assigned",
	},
	[activityLogActions.LEAD_STAGE_CHANGED]: {
		color: "#0891b2",
		Icon: SwapVertOutlinedIcon,
		label: "Stage Changed",
	},
	[activityLogActions.LEAD_DELETED]: {
		color: "#dc2626",
		Icon: DeleteOutlineIcon,
		label: "Removed from Campaign",
	},
	[activityLogActions.LEAD_BULK_DELETED]: {
		color: "#dc2626",
		Icon: DeleteSweepOutlinedIcon,
		label: "Bulk Removed",
	},
	[activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN]: {
		color: "#ea580c",
		Icon: DeleteOutlineIcon,
		label: "Removed from Campaign",
	},
};

const getItemCfg = (item: TimelineItem) => {
	if (item.source === "lead") {
		return (
			LEAD_ACTION_CONFIG[item.action] ?? {
				color: theme.palette.primary.main,
				Icon: HistoryIcon,
				label: item.actionText,
			}
		);
	}
	return (
		CAMPAIGN_ACTION_CONFIG[item.action] ?? {
			color: theme.palette.primary.main,
			Icon: HistoryIcon,
			label: item.actionText,
		}
	);
};

const FILTER_OPTIONS = [
	{ label: "All Activities", value: "" },
	{
		label: "Lead Created",
		value: `lead-${leadActivityActions.LEAD_UPLOADED}`,
	},
	{
		label: "Lead Info Updated",
		value: `lead-${leadActivityActions.LEAD_UPDATED}`,
	},
	{
		label: "Globally Deleted",
		value: `lead-${leadActivityActions.LEAD_GLOBALLY_DELETED}`,
	},
	{
		label: "Caller Assigned",
		value: `campaign-${activityLogActions.LEAD_CALLER_ASSIGNED}`,
	},
	{
		label: "Call Log Added",
		value: `campaign-${activityLogActions.CALL_LOG_ADDED}`,
	},
	{
		label: "Stage Changed",
		value: `campaign-${activityLogActions.LEAD_STAGE_CHANGED}`,
	},
	{
		label: "Campaign Fields Updated",
		value: `campaign-${activityLogActions.LEAD_UPDATED}`,
	},
	{
		label: "Added to Campaign",
		value: `campaign-${activityLogActions.LEAD_MOVED}`,
	},
	{
		label: "Removed from Campaign",
		value: `campaign-${activityLogActions.LEAD_DELETED}`,
	},
	{
		label: "Bulk Removed",
		value: `campaign-${activityLogActions.LEAD_BULK_DELETED}`,
	},
	{
		label: "Removed from Campaign",
		value: `campaign-${activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN}`,
	},
];

const renderLeadUpdated = (meta: Record<string, unknown>): ReactNode => {
	const cf = meta.changedFields as Record<string, ChangedField> | undefined;
	const hasFields = cf && Object.keys(cf).length > 0;
	const formatValue = (
		key: string,
		val: string | null | boolean | number
	): string | null => {
		if (
			val === null ||
			val === undefined ||
			val === "" ||
			val === "null" ||
			val === "undefined"
		)
			return null;
		if (key === "leadStatus")
			return callingStatusNumToStr[Number(val)] ?? String(val);
		if (key === "interestedInEngineering" || key === "bootCampAttended")
			return val === true || val === "true" ? "Yes" : "No";
		return String(val);
	};
	return (
		<Box
			sx={{
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 1,
				overflow: "hidden",
			}}
		>
			<Box
				sx={{
					px: 2,
					py: 1,
					bgcolor: "background.default",
					borderBottom: "1px solid",
					borderColor: "divider",
				}}
			>
				<Typography
					sx={{
						fontSize: 10,
						fontWeight: 700,
						letterSpacing: 0.8,
						textTransform: "uppercase",
						color: "text.secondary",
					}}
				>
					Changed Fields
				</Typography>
			</Box>
			<Box>
				{hasFields ? (
					Object.entries(cf!).map(([k, v]) => (
						<Box key={k} sx={{ px: 2 }}>
							<FieldDiffRow
								label={FIELD_LABELS[k] ?? k}
								from={formatValue(k, v.from)}
								to={formatValue(k, v.to)}
							/>
						</Box>
					))
				) : (
					<Box sx={{ px: 2, py: 1.5 }}>
						<Typography
							variant="caption"
							color="text.disabled"
							fontStyle="italic"
						>
							No changes recorded.
						</Typography>
					</Box>
				)}
			</Box>
		</Box>
	);
};

const renderCallLog = (meta: Record<string, unknown>): ReactNode => {
	const callLog = meta.callLog as
		| {
				remarks: string;
				leadStatusAfterCall: number;
				callPickedBy?: string | null;
				feeDiscussion?: string | null;
				scopeOfDegree?: string | null;
				programDetails?: string | null;
				campusLocation?: string | null;
				uspsExplained?: string | null;
				nextAction?: string | null;
				hasRecording: boolean;
				callDate: string;
				caller?: { name: string; email?: string | null } | null;
				leadStatusBefore?: number;
				leadStatusAfter?: number;
				callRecordingUrl?: string | null;
		  }
		| undefined;

	// followUpDateTime lives directly on meta, not inside callLog
	const followUpDateTime = meta.followUpDateTime as string | null | undefined;

	if (!callLog)
		return (
			<Typography
				variant="body2"
				color="text.secondary"
				fontStyle="italic"
			>
				No call details available.
			</Typography>
		);

	const rows = [
		{ label: "Call Picked By", value: callLog.callPickedBy },
		{ label: "Fee Discussion", value: callLog.feeDiscussion },
		{ label: "Scope of Degree", value: callLog.scopeOfDegree },
		{ label: "Program Details", value: callLog.programDetails },
		{ label: "Campus Location", value: callLog.campusLocation },
		{ label: "USPs Explained", value: callLog.uspsExplained },
		{ label: "Next Action", value: callLog.nextAction },
	].filter(r => r.value);

	const formattedFollowUp = (() => {
		if (!followUpDateTime) return null;
		try {
			const d = new Date(followUpDateTime);
			if (isNaN(d.getTime())) return null;
			return d.toLocaleString("en-IN", {
				day: "2-digit",
				month: "short",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
				hour12: true,
			});
		} catch {
			return null;
		}
	})();

	return (
		<Stack spacing={1.5}>
			{callLog.caller && (
				<Stack spacing={0}>
					<Box
						sx={{
							px: 1,
							py: 0.75,
							bgcolor: "background.default",
							borderRadius: 1,
							mb: 1,
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "text.secondary",
							}}
						>
							Called By
						</Typography>
					</Box>
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
							gap: 1.5,
							border: "1px solid",
							borderColor: "divider",
							borderRadius: 1,
							px: 1.5,
							py: 1.25,
							bgcolor: "background.paper",
						}}
					>
						<Avatar
							src={fallbackImage({
								firstName:
									callLog.caller.name.split(" ")[0] ?? "",
								lastName:
									callLog.caller.name.split(" ")[1] ?? "",
							})}
							sx={{
								width: 36,
								height: 36,
								flexShrink: 0,
								fontSize: 13,
							}}
						/>
						<Box sx={{ minWidth: 0 }}>
							<Typography
								sx={{
									fontSize: 13,
									fontWeight: 700,
									color: "text.primary",
									lineHeight: 1.3,
									mb: 0.25,
									textTransform: "capitalize",
								}}
								noWrap
							>
								{callLog.caller.name}
							</Typography>
							{callLog.caller.email && (
								<Typography
									variant="caption"
									component="div"
									sx={{
										color: "text.secondary",
										display: "flex",
										alignItems: "center",
										gap: 0.5,
									}}
								>
									<EmailOutlinedIcon sx={{ fontSize: 12 }} />
									{callLog.caller.email}
								</Typography>
							)}
						</Box>
					</Box>
				</Stack>
			)}

			{callLog.leadStatusBefore !== undefined &&
				callLog.leadStatusAfter !== undefined && (
					<Box
						sx={{
							border: "1px solid",
							borderColor: "divider",
							borderRadius: 1,
							overflow: "hidden",
						}}
					>
						<Box
							sx={{
								px: 2,
								py: 1,
								bgcolor: "background.default",
								borderBottom: "1px solid",
								borderColor: "divider",
							}}
						>
							<Typography
								sx={{
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
									color: "text.secondary",
								}}
							>
								Status Changed
							</Typography>
						</Box>
						<Box sx={{ px: 2 }}>
							<FieldDiffRow
								label="Lead Status"
								from={
									callingStatusNumToStr[
										callLog.leadStatusBefore
									] ?? String(callLog.leadStatusBefore)
								}
								to={
									callingStatusNumToStr[
										callLog.leadStatusAfter
									] ?? String(callLog.leadStatusAfter)
								}
							/>
						</Box>
					</Box>
				)}

			{/* Follow-up DateTime — shown when present */}
			{formattedFollowUp && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "rgba(255, 167, 38, 0.4)",
						borderRadius: 1,
						overflow: "hidden",
						bgcolor: "rgba(255, 167, 38, 0.06)",
					}}
				>
					<Box
						sx={{
							px: 2,
							py: 1,
							borderBottom: "1px solid",
							borderColor: "rgba(255, 167, 38, 0.3)",
							display: "flex",
							alignItems: "center",
							gap: 0.75,
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "warning.main",
							}}
						>
							Follow-up Scheduled
						</Typography>
					</Box>
					<Box sx={{ px: 2, py: 1.25 }}>
						<Typography
							sx={{
								fontSize: 13,
								fontWeight: 700,
								color: "warning.dark",
							}}
						>
							{formattedFollowUp}
						</Typography>
					</Box>
				</Box>
			)}

			<Box
				sx={{
					border: "1px solid",
					borderColor: "primary.light",
					borderRadius: 1,
					overflow: "hidden",
				}}
			>
				<Box
					sx={{
						px: 2,
						py: 1,
						bgcolor: "background.default",
						borderBottom: "1px solid",
						borderColor: "divider",
					}}
				>
					<Typography
						sx={{
							fontSize: 10,
							fontWeight: 700,
							letterSpacing: 0.8,
							textTransform: "uppercase",
							color: "text.secondary",
						}}
					>
						Remark
					</Typography>
				</Box>
				<Box sx={{ px: 2, py: 1.5 }}>
					<Typography
						sx={{
							fontSize: 13,
							color: "text.primary",
							lineHeight: 1.6,
							whiteSpace: "pre-wrap",
							wordBreak: "break-word",
						}}
					>
						{callLog.remarks}
					</Typography>
				</Box>
			</Box>

			{rows.length > 0 && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							px: 2,
							py: 1,
							bgcolor: "background.default",
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "text.secondary",
							}}
						>
							Call Details
						</Typography>
					</Box>
					<Stack>
						{rows.map((row, i) => (
							<Box
								key={i}
								sx={{
									px: 2,
									py: 1.25,
									borderBottom:
										i < rows.length - 1
											? "1px solid"
											: "none",
									borderColor: "divider",
								}}
							>
								<Typography
									sx={{
										fontSize: 10,
										fontWeight: 700,
										color: "text.secondary",
										letterSpacing: 0.5,
										textTransform: "uppercase",
										mb: 0.4,
									}}
								>
									{row.label}
								</Typography>
								<Typography
									sx={{
										fontSize: 13,
										color: "text.primary",
										wordBreak: "break-word",
									}}
								>
									{row.value}
								</Typography>
							</Box>
						))}
					</Stack>
				</Box>
			)}

			{callLog.hasRecording && callLog.callRecordingUrl && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "success.light",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							px: 2,
							py: 1,
							bgcolor: "background.default",
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "text.secondary",
							}}
						>
							Call Recording
						</Typography>
					</Box>
					<Box sx={{ px: 2, py: 1.5 }}>
						<audio
							controls
							src={callLog.callRecordingUrl}
							style={{ width: "100%", height: 36 }}
						/>
					</Box>
				</Box>
			)}
		</Stack>
	);
};

const renderCallerAssigned = (
	meta: Record<string, unknown>,
	item: TimelineItem
): ReactNode => {
	const caller = meta.caller as
		| { name: string; email?: string | null; mobile?: string | null }
		| undefined;
	return (
		<Stack spacing={1.5}>
			{caller && (
				<Stack spacing={0}>
					<Box
						sx={{
							px: 1,
							py: 0.75,
							bgcolor: "background.default",
							borderRadius: 1,
							mb: 1,
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "text.secondary",
							}}
						>
							Assigned To
						</Typography>
					</Box>
					<LeadCard
						name={caller.name}
						email={caller.email}
						studentMobile={caller.mobile}
					/>
				</Stack>
			)}
			{item.campaign && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Campaign
					</Typography>
					<Typography
						sx={{
							fontSize: 12,
							fontWeight: 700,
							color: "text.primary",
						}}
					>
						{item.campaign.campaignName}
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

const renderStageChanged = (
	meta: Record<string, unknown>,
	item: TimelineItem
): ReactNode => {
	const changedStage = meta.changedStage as
		| { from: number; to: number }
		| undefined;
	if (!changedStage) return null;
	const from = Number(changedStage.from);
	const to = Number(changedStage.to);
	const fwd = to > from;

	return (
		<Stack spacing={1.5}>
			<Box
				sx={{
					borderRadius: 1,
					border: "1px solid",
					borderColor: fwd ? "primary.light" : "warning.light",
					overflow: "hidden",
				}}
			>
				<Box
					sx={{
						px: 2,
						py: 1.5,
						borderBottom: "1px solid",
						borderColor: fwd ? "primary.light" : "warning.light",
					}}
				>
					<Stack direction="row" alignItems="center" spacing={1}>
						<Chip
							label={`Stage ${from}`}
							size="small"
							variant="outlined"
							sx={{ borderRadius: "100px", fontWeight: 700 }}
						/>
						<ArrowForwardIcon
							sx={{
								color: fwd ? "primary.main" : "warning.main",
								fontSize: 16,
								transform: fwd ? "none" : "rotate(180deg)",
							}}
						/>
						<Chip
							label={`Stage ${to}`}
							size="small"
							sx={{
								borderRadius: "100px",
								fontWeight: 700,
								bgcolor: fwd ? "primary.main" : "warning.main",
								color: "background.paper",
							}}
						/>
					</Stack>
				</Box>
				<Box sx={{ px: 2, py: 1.25 }}>
					<Typography
						sx={{
							fontSize: 12,
							color: fwd ? "primary.dark" : "warning.dark",
							fontWeight: 600,
						}}
					>
						{fwd ? "Moved Forward" : "Moved Back"}
					</Typography>
				</Box>
			</Box>
			{item.campaign && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Campaign
					</Typography>
					<Typography
						sx={{
							fontSize: 12,
							fontWeight: 700,
							color: "text.primary",
						}}
					>
						{item.campaign.campaignName}
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

const renderLeadMoved = (meta: Record<string, unknown>): ReactNode => {
	const campaign = meta.campaign as
		| { campaignName: string; campaignStatus: string; campaignType: string }
		| undefined;
	const totalMoved = Number(meta.totalMoved ?? meta.count ?? 0);
	const totalSkipped = Number(meta.totalSkipped ?? 0);

	return (
		<Stack spacing={1.5}>
			{campaign && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "primary.light",
						borderRadius: 1,
						px: 2,
						py: 1.5,
					}}
				>
					<Typography
						sx={{
							fontSize: 10,
							fontWeight: 700,
							letterSpacing: 0.8,
							textTransform: "uppercase",
							color: "primary.dark",
							mb: 0.75,
						}}
					>
						Destination Campaign
					</Typography>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "text.primary",
							mb: 0.25,
						}}
					>
						{campaign.campaignName}
					</Typography>
					<Stack direction="row" spacing={1} alignItems="center">
						<Chip
							label={campaign.campaignType}
							size="small"
							sx={{
								height: 18,
								fontSize: 10,
								fontWeight: 700,
								bgcolor: "primary.light",
								color: "primary.main",
								borderRadius: "100px",
							}}
						/>
						<Box
							sx={{
								width: 6,
								height: 6,
								borderRadius: "50%",
								bgcolor:
									campaign.campaignStatus === "Active"
										? "success.main"
										: "text.disabled",
							}}
						/>
						<Typography
							variant="caption"
							sx={{
								color:
									campaign.campaignStatus === "Active"
										? "success.dark"
										: "text.secondary",
								fontWeight: 600,
							}}
						>
							{campaign.campaignStatus}
						</Typography>
					</Stack>
				</Box>
			)}
			{totalMoved > 0 && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Leads Moved
					</Typography>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "primary.main",
						}}
					>
						{totalMoved}
					</Typography>
				</Box>
			)}
			{totalSkipped > 0 && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						border: "1px solid",
						borderColor: "warning.light",
						borderRadius: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "warning.dark",
							fontWeight: 500,
						}}
					>
						Already in campaign (skipped)
					</Typography>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "warning.dark",
						}}
					>
						{totalSkipped}
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

const renderGloballyDeleted = (meta: Record<string, unknown>): ReactNode => {
	const lead = meta.lead as
		| {
				name: string;
				studentMobile?: string | null;
				parentMobile?: string | null;
				whatsappNumber?: string | null;
		  }
		| undefined;
	const totalCampaignsRemoved = Number(meta.totalCampaignsRemoved ?? 0);

	return (
		<Stack spacing={1.5}>
			{lead && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "error.light",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box sx={{ px: 2, py: 1 }}>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "error.dark",
							}}
						>
							Deleted Lead
						</Typography>
					</Box>
					<LeadCard
						name={lead.name}
						studentMobile={lead.studentMobile}
						parentMobile={lead.parentMobile}
						whatsappNumber={lead.whatsappNumber}
					/>
				</Box>
			)}
			{totalCampaignsRemoved > 0 && (
				<Box
					sx={{
						px: 2,
						py: 1.5,
						borderRadius: 1,
						border: "1px solid",
						borderColor: "divider",
						bgcolor: "background.default",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Removed from campaigns
					</Typography>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "error.main",
						}}
					>
						{totalCampaignsRemoved}
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

const renderLeadCreated = (
	meta: Record<string, unknown>,
	item: TimelineItem
): ReactNode => {
	const lead = meta.lead as
		| {
				name: string;
				studentMobile?: string | null;
				parentMobile?: string | null;
				whatsappNumber?: string | null;
		  }
		| undefined;
	const isGlobal = meta.isGlobal as boolean;
	const sourceType = (meta.sourceType as string) ?? "uploaded";

	return (
		<Stack spacing={1.5}>
			{lead && (
				<Box
					sx={{
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							px: 2,
							py: 1,
							bgcolor: "background.default",
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "text.secondary",
							}}
						>
							Lead Info
						</Typography>
					</Box>
					<LeadCard
						name={lead.name}
						studentMobile={lead.studentMobile}
						parentMobile={lead.parentMobile}
						whatsappNumber={lead.whatsappNumber}
					/>
				</Box>
			)}

			<Box
				sx={{
					px: 2,
					py: 1.25,
					borderRadius: 1,
					border: "1px solid",
					borderColor: "divider",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<Typography
					sx={{
						fontSize: 12,
						color: "text.secondary",
						fontWeight: 500,
					}}
				>
					Platform Entry
				</Typography>
				<Chip
					label={isGlobal ? "Platform Leads" : "Direct Campaign"}
					size="small"
					sx={{
						height: 20,
						fontSize: 10,
						fontWeight: 700,
						bgcolor: isGlobal ? "success.light" : "primary.light",
						color: isGlobal ? "success.dark" : "primary.main",
						borderRadius: "100px",
					}}
				/>
			</Box>

			{item.campaign && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						borderRadius: 1,
						border: "1px solid",
						borderColor: "divider",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Initial Campaign
					</Typography>
					<Typography
						sx={{
							fontSize: 12,
							fontWeight: 700,
							color: "text.primary",
						}}
					>
						{item.campaign.campaignName}
					</Typography>
				</Box>
			)}

			{!isGlobal && (
				<Box
					sx={{
						px: 2,
						py: 1.25,
						borderRadius: 1,
						border: "1px solid",
						borderColor: "divider",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Source Type
					</Typography>
					<Typography
						sx={{
							fontSize: 12,
							fontWeight: 700,
							color: "text.primary",
							textTransform: "capitalize",
						}}
					>
						{sourceType}
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

const DetailPanel = ({
	item,
	detailItem,
	detailLoading,
	onClose,
	activeLeadType,
	setActiveLeadType,
}: {
	item: TimelineItem | null;
	detailItem: TimelineItem | null;
	detailLoading: boolean;
	onClose: () => void;
	activeLeadType: "saved" | "failed" | null;
	setActiveLeadType: React.Dispatch<
		React.SetStateAction<"saved" | "failed" | null>
	>;
}) => {
	const renderItem = detailItem ?? item;
	const cfg = item
		? getItemCfg(item)
		: { color: theme.palette.primary.main, Icon: HistoryIcon };
	const { Icon } = cfg;

	const renderBody = (): ReactNode => {
		if (!renderItem) return null;
		const meta = renderItem.metadata ?? {};
		const { action, source, _id } = renderItem;

		if (_id.startsWith("create-")) {
			return renderLeadCreated(meta, renderItem);
		}

		if (source === "lead") {
			if (action === leadActivityActions.LEAD_UPDATED)
				return renderLeadUpdated(meta);
			if (action === leadActivityActions.LEAD_MOVED)
				return renderLeadMoved(meta);
			if (action === leadActivityActions.LEAD_GLOBALLY_DELETED)
				return renderGloballyDeleted(meta);
		} else {
			if (action === activityLogActions.LEAD_UPDATED)
				return renderLeadUpdated(meta);
			if (action === activityLogActions.CALL_LOG_ADDED)
				return renderCallLog(meta);
			if (action === activityLogActions.LEAD_MOVED) {
				const campaignData = renderItem.campaign ?? item?.campaign;
				return (
					<Box
						sx={{
							px: 2,
							py: 1.5,
							border: "1px solid",
							borderColor: "primary.light",
							borderRadius: 1,
						}}
					>
						<Typography
							sx={{
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: 0.8,
								textTransform: "uppercase",
								color: "primary.dark",
								mb: 0.75,
							}}
						>
							Moved to Campaign
						</Typography>
						{campaignData && (
							<Stack spacing={0.75}>
								<Typography
									sx={{
										fontSize: 13,
										fontWeight: 700,
										color: "text.primary",
									}}
								>
									{campaignData.campaignName}
								</Typography>
								<Stack
									direction="row"
									spacing={1}
									alignItems="center"
								>
									<Chip
										label={campaignData.campaignType}
										size="small"
										sx={{
											height: 18,
											fontSize: 10,
											fontWeight: 700,
											bgcolor: "primary.light",
											color: "primary.main",
											borderRadius: "100px",
										}}
									/>
									<Box
										sx={{
											width: 6,
											height: 6,
											borderRadius: "50%",
											bgcolor:
												campaignData.campaignStatus ===
												"Active"
													? "success.main"
													: "text.disabled",
										}}
									/>
									<Typography
										variant="caption"
										sx={{
											color:
												campaignData.campaignStatus ===
												"Active"
													? "success.dark"
													: "text.secondary",
											fontWeight: 600,
										}}
									>
										{campaignData.campaignStatus}
									</Typography>
								</Stack>
							</Stack>
						)}
					</Box>
				);
			}
			if (action === activityLogActions.LEAD_BATCH_UPLOADED)
				return renderLeadCreated(meta, renderItem);
			if (action === activityLogActions.LEAD_CALLER_ASSIGNED)
				return renderCallerAssigned(meta, renderItem);
			if (action === activityLogActions.LEAD_STAGE_CHANGED)
				return renderStageChanged(meta, renderItem);
			if (
				action === activityLogActions.LEAD_DELETED ||
				action === activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN
			) {
				const lead = meta.lead as
					| {
							name: string;
							studentMobile?: string | null;
							parentMobile?: string | null;
							whatsappNumber?: string | null;
							stage?: number | null;
					  }
					| undefined;
				if (!lead)
					return (
						<Typography
							variant="body2"
							color="text.secondary"
							fontStyle="italic"
						>
							No lead details available.
						</Typography>
					);
				return (
					<Box
						sx={{
							border: "1px solid",
							borderColor: "error.light",
							borderRadius: 1,
							overflow: "hidden",
						}}
					>
						<Box
							sx={{
								px: 2,
								py: 1,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<Typography
								sx={{
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
									color: "error.dark",
								}}
							>
								Lead Removed
							</Typography>
							{lead.stage != null && (
								<Chip
									label={`Stage ${lead.stage}`}
									size="small"
									sx={{
										height: 18,
										fontSize: 10,
										fontWeight: 700,
										bgcolor: "background.paper",
										color: "error.dark",
										borderRadius: "100px",
									}}
								/>
							)}
						</Box>
						<LeadCard
							name={lead.name}
							studentMobile={lead.studentMobile}
							parentMobile={lead.parentMobile}
							whatsappNumber={lead.whatsappNumber}
						/>
					</Box>
				);
			}
		}
		return (
			<Typography
				variant="body2"
				color="text.secondary"
				fontStyle="italic"
			>
				No additional details.
			</Typography>
		);
	};

	const isUploadAction =
		!renderItem?._id?.startsWith("create-") &&
		((renderItem?.source === "lead" &&
			renderItem.action === leadActivityActions.LEAD_UPLOADED) ||
			(renderItem?.source === "campaign" &&
				renderItem.action === activityLogActions.LEAD_BATCH_UPLOADED));

	const totalCreated = Number(
		renderItem?.metadata?.totalCreated ??
			renderItem?.metadata?.totalSaved ??
			0
	);
	const totalFailed = Number(renderItem?.metadata?.totalFailed ?? 0);

	return (
		<Box
			sx={{
				position: "fixed",
				top: TOPBAR_HEIGHT,
				right: 0,
				bottom: 0,
				width: item ? { xs: "100%", sm: 380 } : 0,
				overflow: "hidden",
				transition: "width 0.25s ease",
				borderLeft: item ? "1px solid" : "none",
				borderColor: "divider",
				bgcolor: "background.paper",
				display: "flex",
				flexDirection: "column",
				zIndex: { xs: 1200, sm: "auto" },
			}}
		>
			{item && (
				<>
					<Box
						sx={{
							px: 2.5,
							py: 2,
							borderBottom: "1px solid",
							borderColor: "divider",
							flexShrink: 0,
						}}
					>
						<Stack
							direction="row"
							alignItems="flex-start"
							justifyContent="space-between"
						>
							<Stack
								direction="row"
								alignItems="flex-start"
								spacing={1.5}
							>
								<Box
									sx={{
										width: 34,
										height: 34,
										borderRadius: "50%",
										bgcolor: `${cfg.color}15`,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										flexShrink: 0,
									}}
								>
									<Icon
										sx={{ fontSize: 17, color: cfg.color }}
									/>
								</Box>
								<Box>
									<Typography
										variant="subtitle2"
										fontWeight={700}
										sx={{
											color: "text.primary",
											lineHeight: 1.3,
											fontSize: 13,
											wordBreak: "break-word",
											overflowWrap: "anywhere",
										}}
									>
										{item.summary}
									</Typography>
									<Typography
										variant="caption"
										sx={{
											color: "text.secondary",
											display: "block",
										}}
									>
										{item.createdBy?.firstName
											? `By ${item.createdBy.firstName} ${item.createdBy.lastName ?? ""} at, `
											: ""}
										{formatDate(item.createdAt)}
									</Typography>
								</Box>
							</Stack>
							<IconButton
								size="small"
								onClick={onClose}
								sx={{ mt: -0.5, flexShrink: 0 }}
							>
								<CloseIcon sx={{ fontSize: 16 }} />
							</IconButton>
						</Stack>
					</Box>

					{isUploadAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<UploadSummaryBar
								totalSaved={totalCreated}
								totalFailed={totalFailed}
								activeLeadType={activeLeadType}
								setActiveLeadType={setActiveLeadType}
							/>
						</Box>
					)}
					<Box sx={{ px: 2.5, py: 2.5, overflowY: "auto", flex: 1 }}>
						{detailLoading ? (
							<Stack
								alignItems="center"
								justifyContent="center"
								minHeight={120}
							>
								<CircularProgress size={24} />
							</Stack>
						) : (
							renderBody()
						)}
					</Box>
				</>
			)}
		</Box>
	);
};

const MonthGroup = ({
	year,
	month,
	items,
	selected,
	onItemClick,
	index,
}: {
	year: number;
	month: number;
	items: TimelineItem[];
	selected: TimelineItem | null;
	onItemClick: (item: TimelineItem) => void;
	index: number;
}) => {
	const [isOpen, setIsOpen] = useState(index === 0);

	return (
		<Box sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
			<Stack
				direction="row"
				alignItems="center"
				justifyContent="space-between"
				onClick={() => setIsOpen(p => !p)}
				sx={{
					px: 2.5,
					py: 1.5,
					cursor: "pointer",
					userSelect: "none",
					transition: "background 0.15s",
					"&:hover": { bgcolor: "action.hover" },
				}}
			>
				<Stack direction="row" alignItems="center" spacing={1}>
					<CalendarMonthOutlinedIcon
						sx={{ fontSize: 15, color: "primary.main" }}
					/>
					<Typography
						variant="caption"
						sx={{
							fontWeight: 700,
							fontSize: 12,
							color: "primary.main",
							letterSpacing: 0.3,
						}}
					>
						{getMonthLabel(year, month)}
					</Typography>
					<Chip
						label={items.length}
						size="small"
						sx={{
							height: 18,
							fontSize: 10,
							fontWeight: 700,
							bgcolor: "primary.light",
							color: "primary.main",
							borderRadius: "100px",
						}}
					/>
				</Stack>
				<ExpandMoreIcon
					sx={{
						fontSize: 18,
						color: "text.secondary",
						transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
						transition: "transform 0.2s",
					}}
				/>
			</Stack>

			<Collapse in={isOpen}>
				<Box sx={{ borderTop: "1px solid", borderColor: "divider" }}>
					{items.map((item, idx) => {
						const cfg = getItemCfg(item);
						const { Icon } = cfg;
						const isSelected =
							selected?._id === item._id &&
							selected?.source === item.source;
						return (
							<Box
								key={`${item.source}-${item._id}`}
								onClick={() => onItemClick(item)}
								sx={{
									display: "flex",
									alignItems: "center",
									px: 2.5,
									py: 1.25,
									gap: 1.5,
									cursor: "pointer",
									borderBottom:
										idx < items.length - 1
											? "1px solid"
											: "none",
									borderColor: "divider",
									bgcolor: isSelected
										? `${cfg.color}08`
										: "transparent",
									"&:hover": {
										bgcolor: isSelected
											? `${cfg.color}10`
											: "action.hover",
									},
									transition: "background 0.12s",
								}}
							>
								<Typography
									variant="caption"
									sx={{
										width: 80,
										flexShrink: 0,
										color: "text.disabled",
										fontSize: 11,
										fontVariantNumeric: "tabular-nums",
									}}
								>
									{formatDate(item.createdAt)}
								</Typography>
								<Avatar
									sx={{
										width: 28,
										height: 28,
										bgcolor: `${cfg.color}15`,
										flexShrink: 0,
									}}
								>
									<Icon
										sx={{ fontSize: 14, color: cfg.color }}
									/>
								</Avatar>
								<Box sx={{ flex: 1, minWidth: 0 }}>
									<Stack
										direction="row"
										alignItems="center"
										spacing={0.75}
									>
										<Typography
											variant="body2"
											sx={{
												fontSize: 13,
												fontWeight: isSelected
													? 600
													: 400,
												color: isSelected
													? cfg.color
													: "text.primary",
												display: "-webkit-box",
												WebkitLineClamp: 3,
												WebkitBoxOrient: "vertical",
												overflow: "hidden",
												wordBreak: "break-word",
											}}
										>
											{item.summary}
										</Typography>
									</Stack>
									<Typography
										variant="caption"
										sx={{
											color: "text.disabled",
											fontSize: 11,
										}}
									>
										{item.createdBy?.firstName
											? `${item.createdBy.firstName} ${item.createdBy.lastName ?? ""}`
											: "System"}
									</Typography>
								</Box>
							</Box>
						);
					})}
				</Box>
			</Collapse>
		</Box>
	);
};

export default function LeadTimeline() {
	const { leadId } = useParams<{ leadId: string }>();
	const { showNotification } = useNotification();

	const [timeline, setTimeline] = useState<TimelineItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [leadInfo, setLeadInfo] = useState<LeadInfo | null>(null);

	const [selected, setSelected] = useState<TimelineItem | null>(null);
	const [detailItem, setDetailItem] = useState<TimelineItem | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [activeLeadType, setActiveLeadType] = useState<
		"saved" | "failed" | null
	>(null);

	const defaultFilters = {
		actionFilter: "",
		startDate: "",
		endDate: "",
	};

	const { filters, setFilters, resetFilters } = usePageFilters(
		`timeline-${leadId}`,
		defaultFilters
	);

	const actionFilter = filters.actionFilter ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	useEffect(() => {
		if (!leadId) return;
		(async () => {
			setLoading(true);
			try {
				const [timelineRes, leadRes] = await Promise.all([
					apiClient.get(`/api/lead-activity/timeline/${leadId}`),
					apiClient.get(`/api/lead/${leadId}`),
				]);
				setTimeline(timelineRes.data.data ?? []);
				setLeadInfo(leadRes.data.data ?? null);
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
			} finally {
				setLoading(false);
			}
		})();
	}, [leadId, showNotification]);

	const handleItemClick = useCallback(
		async (item: TimelineItem) => {
			if (
				selected?._id === item._id &&
				selected?.source === item.source
			) {
				setSelected(null);
				setDetailItem(null);
				setActiveLeadType(null);
				return;
			}
			setSelected(item);
			setDetailItem(null);
			setActiveLeadType(null);
			setDetailLoading(true);
			try {
				if (item._id.startsWith("create-")) {
					setDetailItem(item);
				} else {
					let res;
					if (item.source === "campaign" && item.campaign?._id) {
						res = await apiClient.get(
							`/api/campaign-activity/${item.campaign._id}/${item._id}`
						);
					} else {
						res = await apiClient.get(
							`/api/lead-activity/${item._id}`
						);
					}
					setDetailItem(res.data.data);
				}
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
				setSelected(null);
				setDetailItem(null);
			} finally {
				setDetailLoading(false);
			}
		},
		[selected, showNotification]
	);

	const filteredTimeline = useMemo(() => {
		let items = [...timeline];

		if (actionFilter) {
			const [filterSource, filterAction] = actionFilter.split("-");
			items = items.filter(i => {
				if (i._id.startsWith("create-")) {
					return (
						filterSource === "lead" &&
						Number(filterAction) ===
							leadActivityActions.LEAD_UPLOADED
					);
				}
				return (
					i.source === filterSource &&
					i.action === Number(filterAction)
				);
			});
		}

		if (startDate) {
			const from = new Date(startDate);
			items = items.filter(i => new Date(i.createdAt) >= from);
		}
		if (endDate) {
			const to = new Date(endDate);
			to.setHours(23, 59, 59, 999);
			items = items.filter(i => new Date(i.createdAt) <= to);
		}

		return items;
	}, [timeline, actionFilter, startDate, endDate]);

	const monthGroups = useMemo(() => {
		const map = new Map<
			string,
			{ year: number; month: number; items: TimelineItem[] }
		>();
		for (const item of filteredTimeline) {
			const d = new Date(item.createdAt);
			const year = d.getFullYear();
			const month = d.getMonth() + 1;
			const key = `${year}-${month}`;
			if (!map.has(key)) map.set(key, { year, month, items: [] });
			map.get(key)!.items.push(item);
		}
		return Array.from(map.values());
	}, [filteredTimeline]);

	const hasFilters = !!(actionFilter || startDate || endDate);
	const leadName = leadInfo
		? `${leadInfo.firstName} ${leadInfo.lastName ?? ""}`.trim()
		: "Lead";
	const nameParts = leadName.trim().split(" ");

	return (
		<Box
			sx={{
				mx: "-15px",
				mb: "-15px",
				height: `calc(100vh - ${TOPBAR_HEIGHT}px)`,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				position: "relative",
				paddingRight: selected ? "380px" : 0,
				transition: "padding-right 0.25s ease",
			}}
		>
			<Box sx={{ flexShrink: 0, bgcolor: "background.default" }}>
				<Box sx={{ px: 3, pt: 1, pb: 1.5 }}>
					<Stack direction="row" alignItems="center" spacing={2}>
						{leadInfo && (
							<Avatar
								src={fallbackImage({
									firstName: nameParts[0] ?? "",
									lastName:
										nameParts[1] || nameParts[0] || "",
								})}
								sx={{ width: 40, height: 40, fontSize: 15 }}
							/>
						)}
						<Box>
							<Typography
								variant="h6"
								fontWeight={700}
								sx={{
									fontSize: { xs: 15, sm: 17 },
									textTransform: "capitalize",
								}}
							>
								{leadName}
							</Typography>
							<Typography
								variant="body2"
								color="text.secondary"
								sx={{ fontSize: 13 }}
							>
								Complete activity timeline across all campaigns
							</Typography>
						</Box>
					</Stack>
				</Box>
				<Box
					sx={{
						px: 3,
						py: 1.5,
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
							md: "2fr 1fr 1fr auto",
						},
						gap: 1.5,
						alignItems: "center",
						borderBottom: "1px solid",
						borderColor: "divider",
					}}
				>
					<FormControl size="small" fullWidth>
						<InputLabel shrink>Activity Type</InputLabel>
						<Select
							value={actionFilter}
							label="Activity Type"
							displayEmpty
							renderValue={selected => {
								if (!selected)
									return (
										<span style={{ color: "#9CA3AF" }}>
											All Activities
										</span>
									);
								return (
									FILTER_OPTIONS.find(
										o => o.value === selected
									)?.label ?? selected
								);
							}}
							onChange={e =>
								setFilters({ actionFilter: e.target.value })
							}
							MenuProps={{
								PaperProps: { style: { maxHeight: 320 } },
							}}
						>
							{FILTER_OPTIONS.map(opt => (
								<MenuItem key={opt.value} value={opt.value}>
									{opt.label}
								</MenuItem>
							))}
						</Select>
					</FormControl>

					<TextField
						size="small"
						label="From Date"
						type="date"
						value={startDate}
						onChange={e =>
							setFilters({ startDate: e.target.value })
						}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: endDate || getTodayDate },
						}}
					/>

					<TextField
						size="small"
						label="To Date"
						type="date"
						value={endDate}
						onChange={e => setFilters({ endDate: e.target.value })}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: {
								min: startDate || undefined,
								max: getTodayDate,
							},
						}}
					/>

					{hasFilters && (
						<Button
							size="small"
							variant="outlined"
							color="error"
							onClick={() => resetFilters()}
						>
							Reset
						</Button>
					)}
				</Box>{" "}
			</Box>

			<Box
				sx={{ flex: 1, overflowY: "auto", pl: 3, pt: 2, width: "100%" }}
			>
				{loading ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						minHeight={300}
					>
						<CircularProgress size={28} />
					</Stack>
				) : monthGroups.length === 0 ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						minHeight={300}
						spacing={1.5}
					>
						<HistoryIcon
							sx={{ fontSize: 48, color: "text.disabled" }}
						/>
						<Typography variant="body2" color="text.secondary">
							{hasFilters
								? "No activity matches your filters"
								: "No activity yet"}
						</Typography>
					</Stack>
				) : (
					<Box>
						{monthGroups.map((g, index) => (
							<MonthGroup
								key={`${g.year}-${g.month}`}
								index={index}
								year={g.year}
								month={g.month}
								items={g.items}
								selected={selected}
								onItemClick={handleItemClick}
							/>
						))}
					</Box>
				)}
			</Box>

			{/* Detail panel */}
			<DetailPanel
				item={selected}
				detailItem={detailItem}
				detailLoading={detailLoading}
				activeLeadType={activeLeadType}
				setActiveLeadType={setActiveLeadType}
				onClose={() => {
					setSelected(null);
					setDetailItem(null);
					setActiveLeadType(null);
				}}
			/>
		</Box>
	);
}
