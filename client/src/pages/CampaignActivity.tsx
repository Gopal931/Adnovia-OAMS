import React, {
	useEffect,
	useRef,
	useState,
	useCallback,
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
	Autocomplete,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ToggleOnOutlinedIcon from "@mui/icons-material/ToggleOnOutlined";
import ToggleOffOutlinedIcon from "@mui/icons-material/ToggleOffOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import apiClient from "../config/axios";
import { activityLogActions } from "../constants/index";
import CampaignIcon from "@mui/icons-material/Campaign";
import { fallbackImage } from "../utils/index";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LocalPhoneOutlinedIcon from "@mui/icons-material/LocalPhoneOutlined";
import { callingStatusNumToStr } from "../constants/index";
import { useNotification } from "../contexts/NotificationContext";
import {
	getErrorMessage,
	formatDate,
	getTodayDate,
} from "../component/common/index";
import { theme } from "../theme";
import { TOPBAR_HEIGHT, MONTH_NAMES, FIELD_LABELS } from "../constants/index";
import PhoneCallbackIcon from "@mui/icons-material/PhoneCallback";
import type {
	EnrichedUser,
	ChangedField,
	ActivityLog,
	ActivityLead,
	ActivityMonth,
	CallerUser,
} from "../types/index";
import { useAuth } from "../contexts/AuthContext";
import { usePageFilters } from "../hooks/usePageFilters";

const getMonthLabel = (year: number, month: number) =>
	`${MONTH_NAMES[month - 1]} ${year}`;

const ACTION_CONFIG: Record<number, { color: string; Icon: ElementType }> = {
	[activityLogActions.CAMPAIGN_CREATED]: {
		color: "#2563eb",
		Icon: CampaignIcon,
	},
	[activityLogActions.CAMPAIGN_UPDATED]: {
		color: "#7c3aed",
		Icon: EditOutlinedIcon,
	},
	[activityLogActions.CAMPAIGN_STATUS_CHANGED]: {
		color: "#059669",
		Icon: ToggleOnOutlinedIcon,
	},
	[activityLogActions.CAMPAIGN_CALLERS_UPDATED]: {
		color: "#2563eb",
		Icon: GroupOutlinedIcon,
	},
	[activityLogActions.LEAD_BATCH_UPLOADED]: {
		color: "#059669",
		Icon: CloudUploadOutlinedIcon,
	},
	[activityLogActions.LEAD_UPDATED]: {
		color: "#7c3aed",
		Icon: EditNoteOutlinedIcon,
	},
	[activityLogActions.LEAD_DELETED]: {
		color: "#dc2626",
		Icon: DeleteOutlineIcon,
	},
	[activityLogActions.LEAD_BULK_DELETED]: {
		color: "#dc2626",
		Icon: DeleteSweepOutlinedIcon,
	},
	[activityLogActions.LEAD_CALLER_ASSIGNED]: {
		color: "#ea580c",
		Icon: PersonAddOutlinedIcon,
	},
	[activityLogActions.LEAD_STAGE_CHANGED]: {
		color: "#0891b2",
		Icon: SwapVertOutlinedIcon,
	},
	[activityLogActions.LEAD_MOVED]: {
		color: "#2563eb",
		Icon: SwapVertOutlinedIcon,
	},
	[activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN]: {
		color: "#ea580c",
		Icon: DeleteOutlineIcon,
	},
	[activityLogActions.CALL_LOG_ADDED]: {
		color: "#059669",
		Icon: PhoneCallbackIcon,
	},
};

const getLogCfg = (log: ActivityLog) => {
	const base = ACTION_CONFIG[log.action] ?? {
		color: theme.palette.primary.main,
		Icon: HistoryIcon,
	};
	if (log.action === activityLogActions.CAMPAIGN_STATUS_CHANGED) {
		const isActive =
			(log.metadata as Record<string, unknown>)?.to === "Active" ||
			log.summary?.toLowerCase().includes("to active");
		return {
			color: isActive
				? theme.palette.success.main
				: theme.palette.error.main,
			Icon: isActive ? ToggleOnOutlinedIcon : ToggleOffOutlinedIcon,
		};
	}
	return base;
};

const FieldDiffRow = ({
	label,
	from,
	to,
}: {
	label: string;
	from: string | null;
	to: string | null;
}) => (
	<Box sx={{ py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
		<Typography
			variant="caption"
			sx={{
				color: "text.secondary",
				fontWeight: 600,
				display: "block",
				mb: 0.5,
			}}
		>
			{label}
		</Typography>
		<Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
			<Typography
				variant="caption"
				sx={{
					color: from ? "error.main" : "text.disabled",
					textDecoration: from ? "line-through" : "none",
					px: 1,
					py: 0.25,
					borderRadius: 0.75,
					fontSize: 12,
				}}
			>
				{from || "N/A"}
			</Typography>
			<ArrowForwardIcon sx={{ fontSize: 12, color: "text.disabled" }} />
			<Typography
				variant="caption"
				sx={{
					color: to ? "success.dark" : "text.disabled",
					fontWeight: to ? 600 : 400,
					px: 1,
					py: 0.25,
					borderRadius: 0.75,
					fontSize: 12,
				}}
			>
				{to || "N/A"}
			</Typography>
		</Stack>
	</Box>
);

const CallerCard = ({
	user,
}: {
	user: EnrichedUser;
	type: "added" | "removed" | "neutral";
}) => {
	const nameParts = (user.name ?? "").trim().split(" ");
	const firstName = nameParts[0] ?? "";
	const lastName = nameParts[1] ?? "";

	return (
		<Box
			sx={{
				display: "flex",
				alignItems: "flex-start",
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
					firstName,
					lastName: lastName || firstName,
				})}
				sx={{ width: 36, height: 36, flexShrink: 0, fontSize: 13 }}
			/>
			<Box sx={{ minWidth: 0 }}>
				<Typography
					sx={{
						fontSize: 13,
						fontWeight: 700,
						color: "text.primary",
						lineHeight: 1.3,
						mb: 0.25,
						overflow: "hidden",
						textOverflow: "ellipsis",
						whiteSpace: "nowrap",
						textTransform: "capitalize",
					}}
					noWrap
				>
					{user.name}
				</Typography>
				{user.email && (
					<Typography
						variant="caption"
						component="div"
						sx={{
							color: "text.secondary",
							wordBreak: "break-all",
							display: "-webkit-box",
							WebkitLineClamp: 2,
							WebkitBoxOrient: "vertical",
							overflow: "hidden",
							lineHeight: 1.6,
						}}
					>
						<EmailOutlinedIcon
							sx={{
								fontSize: 13,
								color: "text.secondary",
								verticalAlign: "text-bottom",
								mr: 0.5,
							}}
						/>
						{user.email}
					</Typography>
				)}
				{user.mobile && (
					<Typography
						variant="caption"
						component="div"
						sx={{ color: "text.secondary", lineHeight: 1.6 }}
						noWrap
					>
						<LocalPhoneOutlinedIcon
							sx={{
								fontSize: 13,
								color: "text.secondary",
								verticalAlign: "text-bottom",
								mr: 0.5,
							}}
						/>
						{user.mobile}
					</Typography>
				)}
			</Box>
		</Box>
	);
};

const ActivityLeadsList = ({
	logId,
	campaignId,
	type = "saved",
}: {
	logId: string;
	campaignId: string;
	type?: "saved" | "failed";
	label: string;
}) => {
	const { showNotification } = useNotification();
	const [leads, setLeads] = useState<ActivityLead[]>([]);
	const [hasMore, setHasMore] = useState(false);
	const [loading, setLoading] = useState(false);
	const loaderRef = useRef<HTMLDivElement | null>(null);
	const pageRef = useRef(1);

	const fetchLeads = useCallback(
		async (p: number, reset = false) => {
			setLoading(true);
			try {
				const res = await apiClient.get(
					`/api/campaign-activity/${campaignId}/${logId}/leads`,
					{ params: { page: p, limit: 10, type } }
				);
				const data: ActivityLead[] = res.data.data ?? [];
				setLeads(prev => (reset ? data : [...prev, ...data]));
				setHasMore(p < (res.data.pagination?.pages ?? 1));
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLoading(false);
			}
		},
		[campaignId, logId, type, showNotification]
	);

	useEffect(() => {
		setLeads([]);
		setHasMore(false);
		pageRef.current = 1;
		fetchLeads(1, true);
	}, [logId, type, fetchLeads]);

	useEffect(() => {
		if (!loaderRef.current) return;
		const observer = new IntersectionObserver(
			entries => {
				if (entries[0].isIntersecting && hasMore && !loading) {
					pageRef.current += 1;
					fetchLeads(pageRef.current);
				}
			},
			{ threshold: 1 }
		);
		observer.observe(loaderRef.current);
		return () => observer.disconnect();
	}, [hasMore, loading, fetchLeads]);

	if (loading && leads.length === 0) {
		return (
			<Stack alignItems="center" py={2}>
				<CircularProgress size={18} />
			</Stack>
		);
	}

	if (!loading && leads.length === 0) return null;

	return (
		<Stack spacing={0}>
			<Stack spacing={0.75}>
				{leads.map((lead, i) => {
					const nameParts = (lead.name ?? "").trim().split(" ");
					const firstName = nameParts[0] ?? "";
					const lastName = nameParts[1] ?? "";
					return (
						<Box
							key={lead._id ?? i}
							sx={{
								display: "flex",
								alignItems: "flex-start",
								gap: 1.25,
								border: "1px solid",
								borderColor: lead.isFailed
									? "error.light"
									: "divider",
								borderRadius: 1,
								px: 1.25,
								py: 1,
								bgcolor: "background.paper",
							}}
						>
							<Avatar
								src={fallbackImage({
									firstName,
									lastName: lastName || firstName,
								})}
								sx={{
									width: 30,
									height: 30,
									flexShrink: 0,
									fontSize: 11,
								}}
							/>
							<Box sx={{ minWidth: 0, flex: 1 }}>
								<Stack
									direction="row"
									alignItems="center"
									justifyContent="space-between"
								>
									<Typography
										sx={{
											fontSize: 12,
											fontWeight: 700,
											color: "text.primary",
											overflow: "hidden",
											textOverflow: "ellipsis",
											whiteSpace: "nowrap",
											textTransform: "capitalize",
										}}
									>
										{lead.name}
									</Typography>
									{lead.stage != null && (
										<Chip
											label={`Stage ${lead.stage}`}
											size="small"
											sx={{
												height: 16,
												fontSize: 9,
												fontWeight: 700,
												bgcolor: "primary.light",
												color: "primary.main",
												borderRadius: "100px",
												flexShrink: 0,
											}}
										/>
									)}
								</Stack>
								{[
									lead.studentMobile,
									lead.parentMobile,
									lead.whatsappNumber,
								]
									.filter(Boolean)
									.map((num, idx) => (
										<Typography
											key={idx}
											variant="caption"
											component="div"
											sx={{
												color: "text.secondary",
												lineHeight: 1.5,
											}}
											noWrap
										>
											<LocalPhoneOutlinedIcon
												sx={{
													fontSize: 11,
													verticalAlign:
														"text-bottom",
													mr: 0.4,
												}}
											/>
											{num}
										</Typography>
									))}
								{lead.failedReason && (
									<Typography
										variant="caption"
										sx={{
											color: "error.main",
											lineHeight: 1.4,
											display: "block",
										}}
									>
										{`Failed : `}
										{lead.failedReason}
									</Typography>
								)}
							</Box>
						</Box>
					);
				})}
			</Stack>

			<Box
				ref={loaderRef}
				sx={{ py: 1, display: "flex", justifyContent: "center" }}
			>
				{loading && <CircularProgress size={16} />}
			</Box>
		</Stack>
	);
};

const CallerAssignedSummary = ({
	caller,
	count,
	showLeads,
	onToggle,
}: {
	caller?: EnrichedUser;
	count: number;
	showLeads: boolean;
	onToggle: () => void;
}) => (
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
				<CallerCard user={caller} type="neutral" />
			</Stack>
		)}

		<Box
			onClick={onToggle}
			sx={{
				px: 2,
				py: 2,
				borderRadius: 1,
				border: "1px solid",
				borderColor: showLeads ? "primary.main" : "divider",
				bgcolor: "background.default",
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				cursor: "pointer",
				transition: "all 0.15s",
				"&:hover": { borderColor: "primary.main" },
			}}
		>
			<Typography
				sx={{
					fontSize: 12,
					color: "text.secondary",
					fontWeight: 500,
				}}
			>
				Assigned Leads
			</Typography>
			<Stack direction="row" alignItems="center" spacing={1}>
				<Typography
					sx={{
						fontSize: 13,
						fontWeight: 600,
						color: "primary.main",
					}}
				>
					{count} lead{count !== 1 ? "s" : ""}
				</Typography>
				<ExpandMoreIcon
					sx={{
						fontSize: 14,
						color: "primary.main",
						transform: showLeads ? "rotate(180deg)" : "none",
						transition: "transform 0.2s",
					}}
				/>
			</Stack>
		</Box>
	</Stack>
);
const BulkDeletedSummary = ({
	count,
	stage,
	showLeads,
	onToggle,
}: {
	count: number;
	stage?: number | null;
	showLeads: boolean;
	onToggle: () => void;
}) => (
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
				Total Leads Bulk Deleted
			</Typography>
			{stage != null && (
				<Chip
					label={`Stage ${stage}`}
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
		<Box
			onClick={onToggle}
			sx={{
				px: 2,
				py: 2,
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				cursor: "pointer",
				borderTop: "1px solid",
				borderColor: "error.light",
				transition: "all 0.15s",
				"&:hover": { bgcolor: "error.50" },
			}}
		>
			<Typography
				sx={{
					fontSize: 12,
					color: "text.secondary",
					fontWeight: 500,
				}}
			>
				Deleted Leads
			</Typography>
			<Stack direction="row" alignItems="center" spacing={1}>
				<Typography
					sx={{
						fontSize: 13,
						fontWeight: 600,
						color: "error.main",
					}}
				>
					{count} lead{count !== 1 ? "s" : ""}
				</Typography>
				<ExpandMoreIcon
					sx={{
						fontSize: 14,
						color: "error.main",
						transform: showLeads ? "rotate(180deg)" : "none",
						transition: "transform 0.2s",
					}}
				/>
			</Stack>
		</Box>
	</Box>
);
const MovedLeadsSummary = ({
	count,
	showLeads,
	onToggle,
}: {
	count: number;
	showLeads: boolean;
	onToggle: () => void;
}) => (
	<Box
		sx={{
			borderRadius: 1,
			border: "1px solid",
			borderColor: "primary.light",
			overflow: "hidden",
		}}
	>
		<Box
			sx={{
				px: 2,
				py: 1,
				bgcolor: "background.default",
				borderBottom: "1px solid",
				borderColor: "primary.light",
			}}
		>
			<Typography
				sx={{
					fontSize: 10,
					fontWeight: 700,
					letterSpacing: 0.8,
					textTransform: "uppercase",
					color: "primary.dark",
				}}
			>
				Leads Moved To Campaign
			</Typography>
		</Box>
		<Box
			onClick={onToggle}
			sx={{
				px: 2,
				py: 2,
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				cursor: "pointer",
				transition: "all 0.15s",
				"&:hover": { bgcolor: "primary.50" },
			}}
		>
			<Typography
				sx={{
					fontSize: 12,
					color: "primary.dark",
					fontWeight: 500,
				}}
			>
				Moved Leads
			</Typography>
			<Stack direction="row" alignItems="center" spacing={1}>
				<Typography
					sx={{
						fontSize: 13,
						fontWeight: 600,
						color: "primary.main",
					}}
				>
					{count} lead{count !== 1 ? "s" : ""}
				</Typography>
				<ExpandMoreIcon
					sx={{
						fontSize: 14,
						color: "primary.main",
						transform: showLeads ? "rotate(180deg)" : "none",
						transition: "transform 0.2s",
					}}
				/>
			</Stack>
		</Box>
	</Box>
);
const StageChangedSummary = ({
	changedStage,
	count,
	showLeads,
	onToggle,
}: {
	changedStage?: { from: number; to: number };
	count: number;
	showLeads: boolean;
	onToggle: () => void;
}) => {
	const from = changedStage ? Number(changedStage.from) : NaN;
	const to = changedStage ? Number(changedStage.to) : NaN;
	const fwd = !isNaN(from) && !isNaN(to) && to > from;

	return (
		<Box
			sx={{
				borderRadius: 1,
				border: "1px solid",
				borderColor: fwd ? "primary.light" : "warning.light",
				overflow: "hidden",
			}}
		>
			{changedStage && (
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
			)}
			<Box
				onClick={onToggle}
				sx={{
					px: 2,
					py: 2,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					cursor: "pointer",
					transition: "all 0.15s",
					"&:hover": {
						bgcolor: fwd ? "primary.50" : "warning.50",
					},
				}}
			>
				<Typography
					sx={{
						fontSize: 12,
						color: fwd ? "primary.dark" : "warning.dark",
						fontWeight: 500,
					}}
				>
					{fwd ? "Leads Moved Forward" : "Leads Moved Back"}
				</Typography>
				<Stack direction="row" alignItems="center" spacing={1}>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 600,
							color: fwd ? "primary.main" : "warning.main",
						}}
					>
						{count} lead{count !== 1 ? "s" : ""}
					</Typography>
					<ExpandMoreIcon
						sx={{
							fontSize: 14,
							color: fwd ? "primary.main" : "warning.main",
							transform: showLeads ? "rotate(180deg)" : "none",
							transition: "transform 0.2s",
						}}
					/>
				</Stack>
			</Box>
		</Box>
	);
};
const renderers: Record<
	number,
	(
		meta: Record<string, unknown>,
		leadIds: string[],
		logId: string,
		campaignId: string
	) => ReactNode
> = {
	[activityLogActions.CAMPAIGN_CREATED]: meta => {
		const callers = meta.callers as EnrichedUser[] | undefined;
		const hasCallers = callers && callers.length > 0;

		return (
			<Stack spacing={2}>
				<Stack direction="row" spacing={1.5}>
					{meta.campaignType != null && (
						<Box
							sx={{
								flex: 1,
								px: 2,
								py: 1.5,
								borderRadius: 1,
								border: "1px solid",
								borderColor: "primary.light",
								display: "flex",
								flexDirection: "column",
								gap: 0.4,
							}}
						>
							<Typography
								sx={{
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
								}}
							>
								Type
							</Typography>
							<Typography
								sx={{
									fontSize: 13,
									fontWeight: 600,
									color: "text.primary",
								}}
							>
								{String(meta.campaignType)}
							</Typography>
						</Box>
					)}
					{meta.campaignStatus != null && (
						<Box
							sx={{
								flex: 1,
								px: 2,
								py: 1.5,
								borderRadius: 1,
								border: "1px solid",
								borderColor:
									meta.campaignStatus === "Active"
										? "success.light"
										: "divider",
								display: "flex",
								flexDirection: "column",
								gap: 0.4,
							}}
						>
							<Typography
								sx={{
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
								}}
							>
								Status
							</Typography>
							<Stack
								direction="row"
								alignItems="center"
								spacing={0.75}
							>
								<Box
									sx={{
										width: 7,
										height: 7,
										borderRadius: "50%",
										bgcolor:
											meta.campaignStatus === "Active"
												? "success.main"
												: "text.secondary",
									}}
								/>
								<Typography
									sx={{
										fontSize: 13,
										fontWeight: 600,
										color:
											meta.campaignStatus === "Active"
												? "success.dark"
												: "text.secondary",
									}}
								>
									{String(meta.campaignStatus)}
								</Typography>
							</Stack>
						</Box>
					)}
				</Stack>

				{hasCallers ? (
					<Stack spacing={0}>
						<Box
							sx={{
								px: 1,
								py: 0.75,
								bgcolor: "background.default",
								borderRadius: 1,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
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
								Callers Assigned
							</Typography>
							<Chip
								label={callers!.length}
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
						</Box>
						<Stack spacing={0.75}>
							{callers!.map((c, i) => (
								<CallerCard key={i} user={c} type="neutral" />
							))}
						</Stack>
					</Stack>
				) : meta.totalCallers !== undefined ? (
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
							Callers Assigned
						</Typography>
						<Chip
							label={String(meta.totalCallers)}
							size="small"
							sx={{
								fontWeight: 700,
								fontSize: 12,
								bgcolor: "primary.light",
								color: "primary.main",
								borderRadius: "100px",
								height: 24,
							}}
						/>
					</Box>
				) : null}
			</Stack>
		);
	},

	[activityLogActions.CAMPAIGN_UPDATED]: meta => {
		const cf = meta.changedFields as
			| Record<string, ChangedField>
			| undefined;
		const added = meta.addedCallers as EnrichedUser[] | undefined;
		const removed = meta.removedCallers as EnrichedUser[] | undefined;
		const hasFields = cf && Object.keys(cf).length > 0;
		const hasAdded = added && added.length > 0;
		const hasRemoved = removed && removed.length > 0;
		const hasCallerChanges =
			Number(meta.addedCount ?? 0) > 0 ||
			Number(meta.removedCount ?? 0) > 0;
		if (!meta.changedFields && meta.changedCount !== undefined) {
			return null;
		}
		if (!hasFields && !hasCallerChanges) {
			return (
				<Typography
					variant="body2"
					color="text.secondary"
					fontStyle="italic"
				>
					No changes recorded.
				</Typography>
			);
		}

		return (
			<Stack spacing={2}>
				{hasFields && (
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
							{Object.entries(cf!).map(([k, v]) => (
								<Box key={k} sx={{ px: 2 }}>
									<FieldDiffRow
										label={FIELD_LABELS[k] ?? k}
										from={String(v.from ?? "")}
										to={String(v.to ?? "")}
									/>
								</Box>
							))}
						</Box>
					</Box>
				)}

				{hasCallerChanges && (
					<Stack spacing={1.5}>
						{Number(meta.addedCount ?? 0) > 0 && (
							<Stack spacing={0}>
								<Box
									sx={{
										px: 1,
										py: 0.75,
										borderRadius: 1,
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										mb: 1,
									}}
								>
									<Typography
										sx={{
											fontSize: 10,
											fontWeight: 700,
											letterSpacing: 0.8,
											textTransform: "uppercase",
											color: "success.dark",
										}}
									>
										Callers Added
									</Typography>
									<Chip
										label={String(meta.addedCount ?? 0)}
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
								</Box>
								<Stack spacing={0.75}>
									{hasAdded ? (
										added!.map((c, i) => (
											<CallerCard
												key={i}
												user={c}
												type="added"
											/>
										))
									) : (
										<Typography
											variant="caption"
											color="text.disabled"
											fontStyle="italic"
										>
											None
										</Typography>
									)}
								</Stack>
							</Stack>
						)}
						{Number(meta.removedCount ?? 0) > 0 && (
							<Stack spacing={0}>
								<Box
									sx={{
										px: 1,
										py: 0.75,
										borderRadius: 1,
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										mb: 1,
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
										Callers Removed
									</Typography>
									<Chip
										label={String(meta.removedCount ?? 0)}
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
								</Box>
								<Stack spacing={0.75}>
									{hasRemoved ? (
										removed!.map((c, i) => (
											<CallerCard
												key={i}
												user={c}
												type="removed"
											/>
										))
									) : (
										<Typography
											variant="caption"
											color="text.disabled"
											fontStyle="italic"
										>
											None
										</Typography>
									)}
								</Stack>
							</Stack>
						)}
					</Stack>
				)}
			</Stack>
		);
	},

	[activityLogActions.CAMPAIGN_STATUS_CHANGED]: meta => {
		const from = meta.from as string | null;
		const to = meta.to as string | null;
		const isActive = to === "Active";

		return (
			<Stack spacing={1.5}>
				{to ? (
					<>
						<Box
							sx={{
								px: 2,
								py: 2,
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
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
									color: "text.secondary",
								}}
							>
								Previous Status
							</Typography>
							<Stack
								direction="row"
								alignItems="center"
								spacing={0.75}
							>
								<Box
									sx={{
										width: 7,
										height: 7,
										borderRadius: "50%",
										bgcolor: "text.disabled",
									}}
								/>
								<Typography
									sx={{
										fontSize: 13,
										fontWeight: 600,
										color: "text.secondary",
									}}
								>
									{from}
								</Typography>
							</Stack>
						</Box>
						<Box
							sx={{
								px: 2,
								py: 2,
								borderRadius: 1,
								border: "1px solid",
								borderColor: isActive
									? "success.light"
									: "error.light",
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
									color: isActive
										? "success.dark"
										: "error.dark",
								}}
							>
								Current Status
							</Typography>
							<Stack
								direction="row"
								alignItems="center"
								spacing={0.75}
							>
								{isActive ? (
									<ToggleOnOutlinedIcon
										sx={{
											fontSize: 16,
											color: "success.main",
										}}
									/>
								) : (
									<ToggleOffOutlinedIcon
										sx={{
											fontSize: 16,
											color: "error.main",
										}}
									/>
								)}
								<Typography
									sx={{
										fontSize: 13,
										fontWeight: 600,
										color: isActive
											? "success.dark"
											: "error.dark",
									}}
								>
									{to}
								</Typography>
							</Stack>
						</Box>
					</>
				) : (
					<Typography
						variant="body2"
						color="text.secondary"
						fontStyle="italic"
					>
						No details available.
					</Typography>
				)}
			</Stack>
		);
	},

	[activityLogActions.CAMPAIGN_CALLERS_UPDATED]: meta => {
		const added = meta.addedCallers as EnrichedUser[] | undefined;
		const removed = meta.removedCallers as EnrichedUser[] | undefined;
		const hasAdded = added && added.length > 0;
		const hasRemoved = removed && removed.length > 0;

		return (
			<Stack spacing={1.5}>
				{Number(meta.addedCount ?? 0) > 0 && (
					<Stack spacing={0}>
						<Box
							sx={{
								px: 1,
								py: 0.75,
								borderRadius: 1,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								mb: 1,
							}}
						>
							<Typography
								sx={{
									fontSize: 10,
									fontWeight: 700,
									letterSpacing: 0.8,
									textTransform: "uppercase",
									color: "success.dark",
								}}
							>
								Callers Added
							</Typography>
							<Chip
								label={String(meta.addedCount ?? 0)}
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
						</Box>
						<Stack spacing={0.75}>
							{hasAdded ? (
								added!.map((c, i) => (
									<CallerCard
										key={i}
										user={c}
										type="neutral"
									/>
								))
							) : (
								<Typography
									variant="caption"
									color="text.disabled"
									fontStyle="italic"
								>
									None
								</Typography>
							)}
						</Stack>
					</Stack>
				)}

				{Number(meta.removedCount ?? 0) > 0 && (
					<Stack spacing={0}>
						<Box
							sx={{
								px: 1,
								py: 0.75,
								borderRadius: 1,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								mb: 1,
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
								Callers Removed
							</Typography>
							<Chip
								label={String(meta.removedCount ?? 0)}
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
						</Box>
						<Stack spacing={0.75}>
							{hasRemoved ? (
								removed!.map((c, i) => (
									<CallerCard
										key={i}
										user={c}
										type="neutral"
									/>
								))
							) : (
								<Typography
									variant="caption"
									color="text.disabled"
									fontStyle="italic"
								>
									None
								</Typography>
							)}
						</Stack>
					</Stack>
				)}
			</Stack>
		);
	},

	[activityLogActions.LEAD_BATCH_UPLOADED]: () => {
		// This renderer is not used for LEAD_BATCH_UPLOADED
		// Leads are rendered directly in DetailPanel based on activeLeadType
		return null;
	},

	[activityLogActions.LEAD_UPDATED]: meta => {
		const cf = meta.changedFields as
			| Record<string, ChangedField>
			| undefined;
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
			if (key === "leadStatus") {
				return callingStatusNumToStr[Number(val)] ?? String(val);
			}
			if (
				key === "interestedInEngineering" ||
				key === "bootCampAttended"
			) {
				if (val === true || val === "true") return "Yes";
				if (val === false || val === "false") return "No";
			}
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
	},

	[activityLogActions.LEAD_DELETED]: meta => {
		const lead = meta.lead as
			| {
					name: string;
					studentMobile?: string | null;
					parentMobile?: string | null;
					whatsappNumber?: string | null;
					stage?: number | null;
			  }
			| undefined;

		const nameParts = (lead?.name ?? "").trim().split(" ");
		const firstName = nameParts[0] ?? "";
		const lastName = nameParts[1] ?? "";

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
						Lead Deleted
					</Typography>
					{lead?.stage && (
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

				{lead && (
					<Box
						sx={{
							display: "flex",
							alignItems: "flex-start",
							gap: 1.5,
							px: 1.5,
							py: 1.25,
						}}
					>
						<Avatar
							src={fallbackImage({
								firstName,
								lastName: lastName || firstName,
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
									overflow: "hidden",
									textOverflow: "ellipsis",
									whiteSpace: "nowrap",
									textTransform: "capitalize",
								}}
							>
								{lead.name}
							</Typography>
							{[
								lead.studentMobile,
								lead.parentMobile,
								lead.whatsappNumber,
							]
								.filter(Boolean)
								.map((num, idx) => (
									<Typography
										key={idx}
										variant="caption"
										component="div"
										sx={{
											color: "text.secondary",
											lineHeight: 1.6,
										}}
										noWrap
									>
										<LocalPhoneOutlinedIcon
											sx={{
												fontSize: 13,
												color: "text.secondary",
												verticalAlign: "text-bottom",
												mr: 0.5,
											}}
										/>
										{num}
									</Typography>
								))}
						</Box>
					</Box>
				)}
			</Box>
		);
	},
	[activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN]: meta => {
		const lead = meta.lead as
			| {
					name: string;
					studentMobile?: string | null;
					parentMobile?: string | null;
					whatsappNumber?: string | null;
					stage?: number | null;
			  }
			| undefined;

		const nameParts = (lead?.name ?? "").trim().split(" ");
		const firstName = nameParts[0] ?? "";
		const lastName = nameParts[1] ?? "";

		if (!lead) {
			return (
				<Typography
					variant="body2"
					color="text.secondary"
					fontStyle="italic"
				>
					No removed lead details available.
				</Typography>
			);
		}

		return (
			<Box
				sx={{
					border: "1px solid",
					borderColor: "warning.light",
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
							color: "warning.dark",
						}}
					>
						Lead Removed From Campaign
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
								color: "warning.dark",
								borderRadius: "100px",
							}}
						/>
					)}
				</Box>

				<Box
					sx={{
						display: "flex",
						alignItems: "flex-start",
						gap: 1.5,
						px: 1.5,
						py: 1.25,
					}}
				>
					<Avatar
						src={fallbackImage({
							firstName,
							lastName: lastName || firstName,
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
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: "nowrap",
								textTransform: "capitalize",
							}}
						>
							{lead.name}
						</Typography>
						{[
							lead.studentMobile,
							lead.parentMobile,
							lead.whatsappNumber,
						]
							.filter(Boolean)
							.map((num, idx) => (
								<Typography
									key={idx}
									variant="caption"
									component="div"
									sx={{
										color: "text.secondary",
										lineHeight: 1.6,
									}}
									noWrap
								>
									<LocalPhoneOutlinedIcon
										sx={{
											fontSize: 13,
											color: "text.secondary",
											verticalAlign: "text-bottom",
											mr: 0.5,
										}}
									/>
									{num}
								</Typography>
							))}
					</Box>
				</Box>
			</Box>
		);
	},
	[activityLogActions.LEAD_BULK_DELETED]: () => null,

	[activityLogActions.LEAD_CALLER_ASSIGNED]: () => null,

	[activityLogActions.LEAD_STAGE_CHANGED]: () => null,
	[activityLogActions.CALL_LOG_ADDED]: meta => {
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

		if (!callLog) {
			return (
				<Typography
					variant="body2"
					color="text.secondary"
					fontStyle="italic"
				>
					No call details available.
				</Typography>
			);
		}

		const rows = [
			{ label: "Call Picked By", value: callLog.callPickedBy },
			{ label: "Fee Discussion", value: callLog.feeDiscussion },
			{ label: "Scope of Degree", value: callLog.scopeOfDegree },
			{ label: "Program Details", value: callLog.programDetails },
			{ label: "Campus Location", value: callLog.campusLocation },
			{ label: "USPs Explained", value: callLog.uspsExplained },
			{ label: "Next Action", value: callLog.nextAction },
		].filter(r => r.value);

		return (
			<Stack spacing={1.5}>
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
										callLog.caller.name.split(" ")[1] ??
										callLog.caller.name.split(" ")[0] ??
										"",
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
										overflow: "hidden",
										textOverflow: "ellipsis",
										whiteSpace: "nowrap",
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
										<EmailOutlinedIcon
											sx={{ fontSize: 12 }}
										/>
										{callLog.caller.email}
									</Typography>
								)}
							</Box>
						</Box>
					</Stack>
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
	},
};

const MonthSection = ({
	campaignId,
	year,
	month,
	count,
	selected,
	onLogClick,
	index,
	actionFilter,
	createdByFilter,
	startDate,
	endDate,
}: {
	campaignId: string;
	year: number;
	month: number;
	count: number;
	selected: ActivityLog | null;
	onLogClick: (log: ActivityLog) => void;
	index: number;
	actionFilter?: string;
	createdByFilter?: string;
	startDate?: string;
	endDate?: string;
}) => {
	const { showNotification } = useNotification();
	const [isOpen, setIsOpen] = useState(index === 0);
	const [logs, setLogs] = useState<ActivityLog[]>([]);
	const [loading, setLoading] = useState(false);
	const [hasMore, setHasMore] = useState(false);
	const pageRef = useRef(1);
	const loaderRef = useRef<HTMLDivElement | null>(null);
	const fetchedRef = useRef(false);

	const fetchLogs = useCallback(
		async (p: number, reset = false) => {
			setLoading(true);
			try {
				const res = await apiClient.get(
					`/api/campaign-activity/${campaignId}`,
					{
						params: {
							page: p,
							limit: 20,
							month,
							year,
							...(actionFilter && { action: actionFilter }),
							...(createdByFilter && {
								createdBy: createdByFilter,
							}),
							...(startDate && { startDate }),
							...(endDate && { endDate }),
						},
					}
				);
				const data: ActivityLog[] = res.data.data ?? [];
				setLogs(prev => (reset ? data : [...prev, ...data]));
				setHasMore(p < (res.data.pagination?.pages ?? 1));
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLoading(false);
			}
		},
		[
			campaignId,
			month,
			year,
			actionFilter,
			createdByFilter,
			startDate,
			endDate,
			showNotification,
		]
	);

	const handleToggle = () => {
		setIsOpen(prev => !prev);
	};

	useEffect(() => {
		if (isOpen && !fetchedRef.current) {
			fetchedRef.current = true;
			pageRef.current = 1;
			fetchLogs(1, true);
		}
	}, [isOpen, fetchLogs]);

	useEffect(() => {
		if (!loaderRef.current) return;
		const observer = new IntersectionObserver(
			entries => {
				if (entries[0].isIntersecting && hasMore && !loading) {
					pageRef.current += 1;
					fetchLogs(pageRef.current);
				}
			},
			{ threshold: 1 }
		);
		observer.observe(loaderRef.current);
		return () => observer.disconnect();
	}, [hasMore, loading, fetchLogs]);

	useEffect(() => {
		fetchedRef.current = false;
		setLogs([]);
		setHasMore(false);
		pageRef.current = 1;
		if (isOpen) {
			fetchedRef.current = true;
			fetchLogs(1, true);
		}
	}, [actionFilter, createdByFilter, startDate, endDate]);

	const monthLabel = getMonthLabel(year, month);

	return (
		<Box sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
			<Stack
				direction="row"
				alignItems="center"
				justifyContent="space-between"
				onClick={handleToggle}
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
						{monthLabel}
					</Typography>
					<Chip
						label={count}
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
					{loading && logs.length === 0 && (
						<Stack alignItems="center" py={3}>
							<CircularProgress size={22} />
						</Stack>
					)}

					{logs.map((log, idx) => {
						const cfg = getLogCfg(log);
						const { Icon } = cfg;
						const isSelected = selected?._id === log._id;
						return (
							<Box
								key={log._id}
								onClick={() => onLogClick(log)}
								sx={{
									display: "flex",
									alignItems: "center",
									px: 2.5,
									py: 1.25,
									gap: 1.5,
									cursor: "pointer",
									borderBottom:
										idx < logs.length - 1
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
									{formatDate(log.createdAt)}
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
									<Typography
										variant="body2"
										sx={{
											fontSize: 13,
											fontWeight: isSelected ? 600 : 400,
											color: isSelected
												? cfg.color
												: "text.primary",
											display: "-webkit-box",
											WebkitLineClamp: 4,
											WebkitBoxOrient: "vertical",
											overflow: "hidden",
											wordBreak: "break-word",
										}}
									>
										{log.summary}
									</Typography>
									<Typography
										variant="caption"
										sx={{
											color: "text.disabled",
											fontSize: 11,
										}}
									>
										{log.createdBy?.firstName}{" "}
										{log.createdBy?.lastName ?? ""}
									</Typography>
								</Box>
							</Box>
						);
					})}

					<Box
						ref={loaderRef}
						sx={{
							py: 1,
							display: "flex",
							justifyContent: "center",
						}}
					>
						{loading && logs.length > 0 && (
							<CircularProgress size={16} />
						)}
					</Box>
				</Box>
			</Collapse>
		</Box>
	);
};
const DetailPanel = ({
	log,
	detailLog,
	detailLoading,
	onClose,
	topOffset,
	activeLeadType,
	setActiveLeadType,
}: {
	log: ActivityLog | null;
	detailLog: ActivityLog | null;
	detailLoading: boolean;
	onClose: () => void;
	topOffset?: number;
	activeLeadType: "saved" | "failed" | null;
	setActiveLeadType: React.Dispatch<
		React.SetStateAction<"saved" | "failed" | null>
	>;
}) => {
	const cfg = log
		? getLogCfg(log)
		: { color: theme.palette.primary.main, Icon: HistoryIcon };
	const { Icon } = cfg;

	const renderLog = detailLog ?? log;
	const render = renderLog ? renderers[renderLog.action] : null;

	const totalSaved = Number(renderLog?.metadata?.totalSaved ?? 0);
	const totalFailed = Number(renderLog?.metadata?.totalFailed ?? 0);
	const hasFailed = totalFailed > 0;
	const isUploadAction =
		renderLog?.action === activityLogActions.LEAD_BATCH_UPLOADED;
	const isCallerAssignedAction =
		renderLog?.action === activityLogActions.LEAD_CALLER_ASSIGNED;
	const isLeadMovedAction =
		renderLog?.action === activityLogActions.LEAD_MOVED;
	const isStageChangedAction =
		renderLog?.action === activityLogActions.LEAD_STAGE_CHANGED;
	const isBulkDeletedAction =
		renderLog?.action === activityLogActions.LEAD_BULK_DELETED;
	const caller = renderLog?.metadata?.caller as EnrichedUser | undefined;
	const assignedLeadCount = Number(renderLog?.metadata?.count ?? 0);
	const movedLeadCount = Number(
		renderLog?.metadata?.count ?? renderLog?.metadata?.totalMoved ?? 0
	);
	const stageChanged = renderLog?.metadata?.changedStage as
		| { from: number; to: number }
		| undefined;
	const stageChangedCount = Number(renderLog?.metadata?.count ?? 0);
	const bulkDeletedCount = Number(renderLog?.metadata?.count ?? 0);
	const bulkDeletedStage =
		renderLog?.metadata?.stage != null
			? Number(renderLog.metadata.stage)
			: null;
	const [expandedLeadListLogId, setExpandedLeadListLogId] = useState<
		string | null
	>(null);
	const showLeadList = expandedLeadListLogId === renderLog?._id;

	return (
		<Box
			sx={{
				position: "fixed",
				top: topOffset ?? 81,
				right: 0,
				bottom: 0,
				width: log ? { xs: "100%", sm: 380 } : 0,
				overflow: "hidden",
				transition: "width 0.25s ease",
				borderLeft: log ? "1px solid" : "none",
				borderColor: "divider",
				bgcolor: "background.paper",
				display: "flex",
				flexDirection: "column",
				zIndex: { xs: 1200, sm: "auto" },
			}}
		>
			{log && (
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
										{log.summary}
									</Typography>
									<Typography
										variant="caption"
										sx={{
											color: "text.secondary",
											display: "block",
										}}
									>
										By {log.createdBy?.firstName}{" "}
										{log.createdBy?.lastName ?? ""}
										{" at, "}
										{formatDate(log.createdAt)}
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
							<Stack spacing={1}>
								<Box
									onClick={() =>
										setActiveLeadType(prev =>
											prev === "saved" ? null : "saved"
										)
									}
									sx={{
										px: 2,
										py: 2,
										borderRadius: 1,
										border: "1px solid",
										borderColor:
											activeLeadType === "saved"
												? "success.main"
												: "success.light",
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										cursor: "pointer",
										transition: "all 0.15s",
										"&:hover": {
											borderColor: "success.main",
											bgcolor: "success.light",
										},
									}}
								>
									<Typography
										sx={{ fontSize: 12, fontWeight: 500 }}
									>
										Uploaded Leads
									</Typography>
									<Stack
										direction="row"
										alignItems="center"
										spacing={1}
									>
										<Typography
											sx={{
												fontSize: 13,
												fontWeight: 700,
												color: "success.dark",
											}}
										>
											{totalSaved} lead
											{totalSaved !== 1 ? "s" : ""}
										</Typography>
										<ExpandMoreIcon
											sx={{
												fontSize: 14,
												color: "success.main",
												transform:
													activeLeadType === "saved"
														? "rotate(180deg)"
														: "none",
												transition: "transform 0.2s",
											}}
										/>
									</Stack>
								</Box>

								{hasFailed && (
									<Box
										onClick={() =>
											setActiveLeadType(prev =>
												prev === "failed"
													? null
													: "failed"
											)
										}
										sx={{
											px: 2,
											py: 2,
											borderRadius: 1,
											border: "1px solid",
											borderColor:
												activeLeadType === "failed"
													? "error.main"
													: "error.light",
											display: "flex",
											alignItems: "center",
											justifyContent: "space-between",
											cursor: "pointer",
											transition: "all 0.15s",
											"&:hover": {
												borderColor: "error.main",
												bgcolor: "error.50",
											},
										}}
									>
										<Typography
											sx={{
												fontSize: 12,
												fontWeight: 500,
											}}
										>
											Failed to Upload
										</Typography>
										<Stack
											direction="row"
											alignItems="center"
											spacing={1}
										>
											<Typography
												sx={{
													fontSize: 13,
													fontWeight: 700,
													color: "error.dark",
												}}
											>
												{totalFailed} lead
												{totalFailed !== 1 ? "s" : ""}
											</Typography>
											<ExpandMoreIcon
												sx={{
													fontSize: 14,
													color: "error.main",
													transform:
														activeLeadType ===
														"failed"
															? "rotate(180deg)"
															: "none",
													transition:
														"transform 0.2s",
												}}
											/>
										</Stack>
									</Box>
								)}
								{hasFailed && (
									<Box
										sx={{
											px: 2,
											py: 2,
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
											Total Processed
										</Typography>
										<Typography
											sx={{
												fontSize: 13,
												fontWeight: 700,
												color: "text.primary",
											}}
										>
											{totalSaved + totalFailed} leads
										</Typography>
									</Box>
								)}
							</Stack>
						</Box>
					)}

					{isCallerAssignedAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<CallerAssignedSummary
								caller={caller}
								count={assignedLeadCount}
								showLeads={showLeadList}
								onToggle={() =>
									setExpandedLeadListLogId(prev =>
										prev === renderLog!._id
											? null
											: renderLog!._id
									)
								}
							/>
						</Box>
					)}

					{isLeadMovedAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<MovedLeadsSummary
								count={movedLeadCount}
								showLeads={showLeadList}
								onToggle={() =>
									setExpandedLeadListLogId(prev =>
										prev === renderLog!._id
											? null
											: renderLog!._id
									)
								}
							/>
						</Box>
					)}

					{isStageChangedAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<StageChangedSummary
								changedStage={stageChanged}
								count={stageChangedCount}
								showLeads={showLeadList}
								onToggle={() =>
									setExpandedLeadListLogId(prev =>
										prev === renderLog!._id
											? null
											: renderLog!._id
									)
								}
							/>
						</Box>
					)}

					{isBulkDeletedAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<BulkDeletedSummary
								count={bulkDeletedCount}
								stage={bulkDeletedStage}
								showLeads={showLeadList}
								onToggle={() =>
									setExpandedLeadListLogId(prev =>
										prev === renderLog!._id
											? null
											: renderLog!._id
									)
								}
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
						) : isUploadAction ? (
							activeLeadType ? (
								<ActivityLeadsList
									logId={renderLog!._id}
									campaignId={renderLog!.campaignId}
									type={activeLeadType}
									label={
										activeLeadType === "saved"
											? "Uploaded Leads"
											: "Failed Leads"
									}
								/>
							) : null
						) : isCallerAssignedAction ? (
							showLeadList ? (
								<ActivityLeadsList
									logId={renderLog!._id}
									campaignId={renderLog!.campaignId}
									type="saved"
									label="Assigned Leads"
								/>
							) : null
						) : isLeadMovedAction ? (
							showLeadList ? (
								<ActivityLeadsList
									logId={renderLog!._id}
									campaignId={renderLog!.campaignId}
									type="saved"
									label="Moved Leads"
								/>
							) : null
						) : isStageChangedAction ? (
							showLeadList ? (
								<ActivityLeadsList
									logId={renderLog!._id}
									campaignId={renderLog!.campaignId}
									type="saved"
									label="Leads"
								/>
							) : null
						) : isBulkDeletedAction ? (
							showLeadList ? (
								<ActivityLeadsList
									logId={renderLog!._id}
									campaignId={renderLog!.campaignId}
									type="saved"
									label="Deleted Leads"
								/>
							) : null
						) : render ? (
							render(
								renderLog!.metadata ?? {},
								renderLog!.leadIds ?? [],
								renderLog!._id,
								renderLog!.campaignId
							)
						) : (
							<Typography
								variant="body2"
								color="text.secondary"
								fontStyle="italic"
							>
								No additional details.
							</Typography>
						)}
					</Box>
				</>
			)}
		</Box>
	);
};
const defaultActivityFilters = {
	actionFilter: "",
	createdByFilter: "",
	startDate: "",
	endDate: "",
};

export default function ActivityPage() {
	const { id } = useParams<{ id: string }>();
	const { showNotification } = useNotification();
	const { user } = useAuth();

	const [months, setMonths] = useState<ActivityMonth[]>([]);
	const [monthsLoading, setMonthsLoading] = useState(false);
	const [selected, setSelected] = useState<ActivityLog | null>(null);
	const [detailLog, setDetailLog] = useState<ActivityLog | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [campaignName, setCampaignName] = useState<string>("");
	const [activeLeadType, setActiveLeadType] = useState<
		"saved" | "failed" | null
	>(null);
	const [callerOptions, setCallerOptions] = useState<CallerUser[]>([]);
	const [callersLoading, setCallersLoading] = useState(false);
	const callersFetchedRef = useRef(false);

	const { filters, setFilters, resetFilters } = usePageFilters(
		`activity-${id}`,
		defaultActivityFilters
	);

	const actionFilter = filters.actionFilter ?? "";
	const createdByFilter = filters.createdByFilter ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const fetchMonths = useCallback(async () => {
		if (!id) return;
		setMonthsLoading(true);
		try {
			const res = await apiClient.get(
				`/api/campaign-activity/${id}/months`,
				{
					params: {
						...(actionFilter && { action: actionFilter }),
						...(createdByFilter && { createdBy: createdByFilter }),
						...(startDate && { startDate }),
						...(endDate && { endDate }),
					},
				}
			);
			setMonths(res.data.data ?? []);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setMonthsLoading(false);
		}
	}, [
		id,
		actionFilter,
		createdByFilter,
		startDate,
		endDate,
		showNotification,
	]);

	const handleLogClick = useCallback(
		async (log: ActivityLog) => {
			if (selected?._id === log._id) {
				setSelected(null);
				setDetailLog(null);
				setActiveLeadType(null);
				return;
			}
			setSelected(log);
			setActiveLeadType(null);
			setDetailLog(null);
			setDetailLoading(true);
			try {
				const res = await apiClient.get(
					`/api/campaign-activity/${id}/${log._id}`
				);
				setDetailLog(res.data.data);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
				setSelected(null);
				setDetailLog(null);
			} finally {
				setDetailLoading(false);
			}
		},
		[id, selected, showNotification]
	);

	const fetchCallers = useCallback(async () => {
		if (!id || callersFetchedRef.current || callersLoading) return;
		callersFetchedRef.current = true;
		setCallersLoading(true);
		try {
			let page = 1;
			let allCallers: CallerUser[] = [];
			let hasMore = true;

			while (hasMore) {
				const res = await apiClient.get(
					`/api/campaigns/${id}/callers`,
					{
						params: { page, limit: 10 },
					}
				);
				const data: CallerUser[] = res.data.data ?? [];
				allCallers = [...allCallers, ...data];
				const totalPages = res.data.pagination?.pages ?? 1;
				hasMore = page < totalPages;
				page++;
			}

			setCallerOptions(allCallers);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
			callersFetchedRef.current = false;
		} finally {
			setCallersLoading(false);
		}
	}, [id, callersLoading, showNotification]);

	useEffect(() => {
		if (!id) return;
		(async () => {
			try {
				const res = await apiClient.get(`/api/campaigns/${id}`);
				setCampaignName(res.data.data.campaignName);
			} catch (error) {
				setCampaignName("Campaign Activity");
				showNotification(getErrorMessage(error), "error");
			}
		})();
	}, [id, showNotification]);

	useEffect(() => {
		setSelected(null);
		setDetailLog(null);
		setActiveLeadType(null);
		fetchMonths();
	}, [id, actionFilter, createdByFilter, startDate, endDate, fetchMonths]);
	const createdByOptions = [
		{ _id: "", firstName: "All", lastName: "" },
		...(user
			? [
					{
						_id: user._id,
						firstName: user.firstName,
						lastName: user.lastName ?? "",
					},
				]
			: []),
		...callerOptions,
	];

	return (
		<Box
			sx={{
				margin: "-30px",
				width: "calc(100% + 48px)",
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
				<Box sx={{ px: 6, pt: 3, pb: 2 }}>
					<Typography
						variant="h6"
						fontWeight={700}
						sx={{ fontSize: { xs: 15, sm: 17 } }}
					>
						{campaignName}
					</Typography>
				</Box>

				<Box
					sx={{
						px: 6,
						pb: 2,
						display: "flex",
						flexWrap: "wrap",
						gap: 1.5,
						alignItems: "center",
						borderBottom: "1px solid",
						borderColor: "divider",
					}}
				>
					<FormControl size="small" sx={{ flex: "1 1 180px" }}>
						<InputLabel>Activity Type</InputLabel>
						<Select
							value={actionFilter}
							label="Activity Type"
							onChange={e =>
								setFilters({ actionFilter: e.target.value })
							}
							MenuProps={{
								PaperProps: {
									style: {
										maxHeight: 300,
										width: 250,
									},
								},
							}}
						>
							<MenuItem value="">All Activities</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.CAMPAIGN_CREATED
								)}
							>
								Campaign Created
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.CAMPAIGN_UPDATED
								)}
							>
								Campaign Updated
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.CAMPAIGN_STATUS_CHANGED
								)}
							>
								Status Changed
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.CAMPAIGN_CALLERS_UPDATED
								)}
							>
								Callers Updated
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.LEAD_BATCH_UPLOADED
								)}
							>
								Leads Uploaded
							</MenuItem>
							<MenuItem
								value={String(activityLogActions.LEAD_UPDATED)}
							>
								Lead Updated
							</MenuItem>
							<MenuItem
								value={String(activityLogActions.LEAD_DELETED)}
							>
								Lead Deleted
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.LEAD_BULK_DELETED
								)}
							>
								Bulk Deleted
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.LEAD_CALLER_ASSIGNED
								)}
							>
								Caller Assigned
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.LEAD_STAGE_CHANGED
								)}
							>
								Stage Changed
							</MenuItem>
							<MenuItem
								value={String(activityLogActions.LEAD_MOVED)}
							>
								Lead Moved
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.LEAD_REMOVED_FROM_CAMPAIGN
								)}
							>
								Removed From Campaign
							</MenuItem>
							<MenuItem
								value={String(
									activityLogActions.CALL_LOG_ADDED
								)}
							>
								Call Log Added
							</MenuItem>
						</Select>
					</FormControl>

					<Autocomplete
						onOpen={() => {
							fetchCallers();
						}}
						options={createdByOptions}
						loading={callersLoading}
						size="small"
						getOptionLabel={option =>
							`${option.firstName} ${option.lastName || ""}`.trim()
						}
						isOptionEqualToValue={(option, value) =>
							option._id === value._id
						}
						renderInput={params => (
							<TextField
								{...params}
								label="Created By"
								slotProps={{
									input: {
										...params.InputProps,
									},
								}}
							/>
						)}
						sx={{ flex: "1 1 180px" }}
						value={
							createdByOptions.find(
								c => c._id === createdByFilter
							) || null
						}
						onChange={(_, value) => {
							setFilters({ createdByFilter: value?._id || "" });
						}}
					/>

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
						sx={{ flex: "1 1 150px" }}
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
						sx={{ flex: "1 1 150px" }}
					/>

					{(actionFilter ||
						createdByFilter ||
						startDate ||
						endDate) && (
						<Button
							size="small"
							variant="outlined"
							color="error"
							sx={{ flexShrink: 0 }}
							onClick={() => resetFilters()}
						>
							Reset
						</Button>
					)}
				</Box>
			</Box>

			<Box sx={{ flex: 1, overflowY: "auto", px: 3, pt: 2 }}>
				{monthsLoading ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						minHeight={300}
					>
						<CircularProgress size={28} />
					</Stack>
				) : months.length === 0 ? (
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
							No activity yet
						</Typography>
					</Stack>
				) : (
					<Box>
						{id &&
							months.map((m, index) => (
								<MonthSection
									key={`${m.year}-${m.month}`}
									index={index}
									campaignId={id}
									year={m.year}
									month={m.month}
									count={m.count}
									selected={selected}
									onLogClick={handleLogClick}
									actionFilter={actionFilter}
									createdByFilter={createdByFilter}
									startDate={startDate}
									endDate={endDate}
								/>
							))}
					</Box>
				)}
			</Box>

			<DetailPanel
				log={selected}
				detailLog={detailLog}
				detailLoading={detailLoading}
				activeLeadType={activeLeadType}
				setActiveLeadType={setActiveLeadType}
				onClose={() => {
					setSelected(null);
					setDetailLog(null);
					setActiveLeadType(null);
				}}
				topOffset={TOPBAR_HEIGHT}
			/>
		</Box>
	);
}
