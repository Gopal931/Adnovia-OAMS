import {
	useEffect,
	useState,
	useCallback,
	type ElementType,
	type ReactNode,
} from "react";
import {
	Box,
	Dialog,
	DialogContent,
	Stack,
	Typography,
	IconButton,
	Chip,
	CircularProgress,
	Button,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import HistoryIcon from "@mui/icons-material/History";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ToggleOnOutlinedIcon from "@mui/icons-material/ToggleOnOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import apiClient from "../../config/axios";
import { activityLogActions } from "../../constants/index";

type CallerInfo = {
	_id: string;
	firstName: string;
	lastName?: string;
	email?: string;
};

type ChangedField = {
	from: string | null;
	to: string | null;
};

type ActivityLog = {
	_id: string;
	action: number;
	actionText: string;
	summary: string;
	createdBy: {
		_id: string;
		firstName: string;
		lastName?: string;
		email: string;
		role: number;
	};
	campaignId: string;
	leadIds: string[];
	metadata: Record<string, unknown> | null;
	createdAt: string;
};

type Props = {
	open: boolean;
	onClose: () => void;
	campaignId: string;
};

const ACTION_CONFIG: Record<number, { color: string; Icon: ElementType }> = {
	[activityLogActions.CAMPAIGN_CREATED]: {
		color: "#2563eb",
		Icon: AddCircleOutlineIcon,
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
};
const FIELD_LABELS: Record<string, string> = {
	firstName: "First Name",
	middleName: "Middle Name",
	lastName: "Last Name",
	leadStatus: "Lead Status",
	studentMobile: "Student Mobile",
	parentMobile: "Parent Mobile",
	whatsappNumber: "WhatsApp",
	city: "City",
	class: "Class",
	stream: "Stream",
	schoolName: "School Name",
	sourceOfLead: "Source of Lead",
	assignedCaller: "Assigned Caller",
	campaignName: "Campaign Name",
	campaignDescription: "Description",
	campaignType: "Campaign Type",
	campaignStatus: "Campaign Status",
	dateOfCertification: "Certification Date",
};

const formatTimestamp = (dateStr: string) =>
	new Date(dateStr).toLocaleString("en-IN", {
		day: "2-digit",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});

const getGroupKey = (dateStr: string) => {
	const d = new Date(dateStr);
	return d.toLocaleString("en-IN", { month: "short", year: "numeric" });
};

const groupLogs = (logs: ActivityLog[]) => {
	const groups: Record<string, ActivityLog[]> = {};
	for (const log of logs) {
		const key = getGroupKey(log.createdAt);
		if (!groups[key]) groups[key] = [];
		groups[key].push(log);
	}
	return groups;
};

const SectionLabel = ({ children }: { children: ReactNode }) => (
	<Typography
		variant="caption"
		sx={{
			display: "block",
			fontSize: 10,
			fontWeight: 700,
			letterSpacing: 0.8,
			textTransform: "uppercase",
			color: "text.secondary",
			mb: 1,
		}}
	>
		{children}
	</Typography>
);

const FieldDiffRow = ({
	label,
	from,
	to,
}: {
	label: string;
	from: string | null;
	to: string | null;
}) => (
	<Box sx={{ py: 1, borderBottom: "1px solid #f1f5f9" }}>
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
					color: "error.main",
					textDecoration: "line-through",
					fontSize: 12,
				}}
			>
				{from || "—"}
			</Typography>
			<ArrowForwardIcon sx={{ fontSize: 11, color: "text.secondary" }} />
			<Typography
				variant="caption"
				sx={{ color: "success.main", fontWeight: 600, fontSize: 12 }}
			>
				{to || "—"}
			</Typography>
		</Stack>
	</Box>
);

const CallerPill = ({
	name,
	type,
}: {
	name: string;
	type: "added" | "removed";
}) => (
	<Chip
		label={name}
		size="small"
		variant="outlined"
		sx={{
			borderRadius: "100px",
			fontSize: 11,
			fontWeight: 500,
			color: type === "added" ? "success.main" : "error.main",
			borderColor: type === "added" ? "success.light" : "error.light",
			bgcolor: type === "added" ? "success.light" : "error.light",
		}}
	/>
);

const renderers: Record<
	number,
	(meta: Record<string, unknown>, leadIds: string[]) => ReactNode
> = {
	[activityLogActions.CAMPAIGN_CREATED]: meta => (
		<Stack spacing={2}>
			<Box>
				<SectionLabel>Campaign Info</SectionLabel>
				<Stack direction="row" gap={1} flexWrap="wrap">
					{meta.campaignType != null && (
						<Chip
							label={String(meta.campaignType)}
							size="small"
							variant="outlined"
							sx={{
								borderRadius: "100px",
								fontSize: 12,
								color: "primary.main",
								borderColor: "primary.light",
							}}
						/>
					)}
					{meta.campaignStatus != null && (
						<Chip
							label={String(meta.campaignStatus)}
							size="small"
							sx={{
								borderRadius: "100px",
								fontSize: 12,
								fontWeight: 600,
								bgcolor:
									meta.campaignStatus === "Active"
										? "success.main"
										: "text.secondary",
								color: "background.paper",
							}}
						/>
					)}
				</Stack>
			</Box>
			{meta.callerCount !== undefined && (
				<Box>
					<SectionLabel>Callers Assigned</SectionLabel>
					<Typography variant="body2">
						{String(meta.callerCount)} caller
						{Number(meta.callerCount) !== 1 ? "s" : ""}
					</Typography>
				</Box>
			)}
		</Stack>
	),

	[activityLogActions.CAMPAIGN_UPDATED]: meta => {
		const cf = meta.changedFields as
			| Record<string, ChangedField>
			| undefined;
		const added = meta.addedCallers as CallerInfo[] | undefined;
		const removed = meta.removedCallers as CallerInfo[] | undefined;
		const hasFields = cf && Object.keys(cf).length > 0;
		const hasAdded = added && added.length > 0;
		const hasRemoved = removed && removed.length > 0;

		if (!hasFields && !hasAdded && !hasRemoved)
			return (
				<Typography
					variant="body2"
					color="text.secondary"
					fontStyle="italic"
				>
					No changes recorded.
				</Typography>
			);

		return (
			<Stack spacing={2.5}>
				{hasFields && (
					<Box>
						<SectionLabel>Changed Fields</SectionLabel>
						{Object.entries(cf!).map(([k, v]) => (
							<FieldDiffRow
								key={k}
								label={FIELD_LABELS[k] ?? k}
								from={v.from}
								to={v.to}
							/>
						))}
					</Box>
				)}
				{(hasAdded || hasRemoved) && (
					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<Box flex={1}>
							<SectionLabel>Callers Added</SectionLabel>
							{hasAdded ? (
								<Stack
									direction="row"
									flexWrap="wrap"
									gap={0.75}
								>
									{added!.map((c, i) => (
										<CallerPill
											key={i}
											name={`${c.firstName} ${c.lastName ?? ""}`.trim()}
											type="added"
										/>
									))}
								</Stack>
							) : (
								<Typography
									variant="caption"
									color="text.disabled"
									fontStyle="italic"
								>
									None
								</Typography>
							)}
						</Box>
						<Box flex={1}>
							<SectionLabel>Callers Removed</SectionLabel>
							{hasRemoved ? (
								<Stack
									direction="row"
									flexWrap="wrap"
									gap={0.75}
								>
									{removed!.map((c, i) => (
										<CallerPill
											key={i}
											name={`${c.firstName} ${c.lastName ?? ""}`.trim()}
											type="removed"
										/>
									))}
								</Stack>
							) : (
								<Typography
									variant="caption"
									color="text.disabled"
									fontStyle="italic"
								>
									None
								</Typography>
							)}
						</Box>
					</Stack>
				)}
			</Stack>
		);
	},

	[activityLogActions.CAMPAIGN_STATUS_CHANGED]: meta => (
		<Box>
			<SectionLabel>Current Status</SectionLabel>
			<Chip
				label={String(meta.campaignStatus ?? "")}
				sx={{
					borderRadius: "100px",
					fontWeight: 700,
					fontSize: 13,
					height: 32,
					bgcolor:
						meta.campaignStatus === "Active"
							? "#22c55e"
							: "#94a3b8",
					color: "#fff",
				}}
			/>
		</Box>
	),

	[activityLogActions.CAMPAIGN_CALLERS_UPDATED]: meta => {
		const added = meta.addedCallers as CallerInfo[] | undefined;
		const removed = meta.removedCallers as CallerInfo[] | undefined;
		return (
			<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
				<Box flex={1}>
					<SectionLabel>
						Added ({String(meta.addedCount ?? 0)})
					</SectionLabel>
					{added?.length ? (
						<Stack direction="row" flexWrap="wrap" gap={0.75}>
							{added.map((c, i) => (
								<CallerPill
									key={i}
									name={`${c.firstName} ${c.lastName ?? ""}`.trim()}
									type="added"
								/>
							))}
						</Stack>
					) : (
						<Typography
							variant="caption"
							color="text.disabled"
							fontStyle="italic"
						>
							None
						</Typography>
					)}
				</Box>
				<Box flex={1}>
					<SectionLabel>
						Removed ({String(meta.removedCount ?? 0)})
					</SectionLabel>
					{removed?.length ? (
						<Stack direction="row" flexWrap="wrap" gap={0.75}>
							{removed.map((c, i) => (
								<CallerPill
									key={i}
									name={`${c.firstName} ${c.lastName ?? ""}`.trim()}
									type="removed"
								/>
							))}
						</Stack>
					) : (
						<Typography
							variant="caption"
							color="text.disabled"
							fontStyle="italic"
						>
							None
						</Typography>
					)}
				</Box>
			</Stack>
		);
	},

	[activityLogActions.LEAD_BATCH_UPLOADED]: (meta, leadIds) => (
		<Stack spacing={2}>
			<Box
				sx={{
					p: 2,
					// borderRadius: 2,
					bgcolor: "#f0fdf4",
					border: "1px solid #bbf7d0",
					textAlign: "center",
				}}
			>
				<Typography
					variant="h3"
					fontWeight={800}
					sx={{ color: "#059669", lineHeight: 1 }}
				>
					{String(meta.totalSaved ?? 0)}
				</Typography>
				<Typography variant="body2" color="text.secondary" mt={0.5}>
					leads uploaded successfully
				</Typography>
			</Box>
			{leadIds.length > 0 && (
				<Box>
					<SectionLabel>Total Records Saved</SectionLabel>
					<Typography variant="body2">
						{leadIds.length} lead{leadIds.length !== 1 ? "s" : ""}
					</Typography>
				</Box>
			)}
		</Stack>
	),

	[activityLogActions.LEAD_UPDATED]: meta => {
		const cf = meta.changedFields as
			| Record<string, ChangedField>
			| undefined;
		const hasFields = cf && Object.keys(cf).length > 0;
		return (
			<Stack spacing={2}>
				{meta.leadName != null && (
					<Box>
						<SectionLabel>Lead</SectionLabel>
						<Typography variant="body2" fontWeight={600}>
							{String(meta.leadName)}
						</Typography>
					</Box>
				)}
				<Box>
					<SectionLabel>Changed Fields</SectionLabel>
					{hasFields ? (
						Object.entries(cf!).map(([k, v]) => (
							<FieldDiffRow
								key={k}
								label={FIELD_LABELS[k] ?? k}
								from={v.from}
								to={v.to}
							/>
						))
					) : (
						<Typography
							variant="caption"
							color="text.disabled"
							fontStyle="italic"
						>
							No changes recorded.
						</Typography>
					)}
				</Box>
			</Stack>
		);
	},

	[activityLogActions.LEAD_DELETED]: meta => (
		<Stack spacing={2}>
			{meta.leadName != null && (
				<Box>
					<SectionLabel>Lead</SectionLabel>
					<Typography variant="body2" fontWeight={600}>
						{String(meta.leadName)}
					</Typography>
				</Box>
			)}
			{meta.stage != null && (
				<Box>
					<SectionLabel>Was In Stage</SectionLabel>
					<Chip
						label={`Stage ${meta.stage}`}
						size="small"
						variant="outlined"
						sx={{ borderRadius: "100px", fontWeight: 600 }}
					/>
				</Box>
			)}
		</Stack>
	),

	[activityLogActions.LEAD_BULK_DELETED]: (meta, leadIds) => (
		<Stack spacing={2}>
			<Box
				sx={{
					p: 2,
					borderRadius: 2,
					bgcolor: "#fef2f2",
					border: "1px solid #fecaca",
					textAlign: "center",
				}}
			>
				<Typography
					variant="h3"
					fontWeight={800}
					sx={{ color: "#dc2626", lineHeight: 1 }}
				>
					{String(meta.count ?? 0)}
				</Typography>
				<Typography variant="body2" color="text.secondary" mt={0.5}>
					leads deleted
				</Typography>
			</Box>
			{leadIds.length > 0 && (
				<Box>
					<SectionLabel>Total Affected</SectionLabel>
					<Typography variant="body2">
						{leadIds.length} lead{leadIds.length !== 1 ? "s" : ""}
					</Typography>
				</Box>
			)}
		</Stack>
	),

	[activityLogActions.LEAD_CALLER_ASSIGNED]: (meta, leadIds) => (
		<Stack spacing={2}>
			{meta.callerName != null && (
				<Box>
					<SectionLabel>Caller</SectionLabel>
					<Typography
						variant="subtitle2"
						fontWeight={700}
						sx={{ color: "#ea580c" }}
					>
						{String(meta.callerName)}
					</Typography>
				</Box>
			)}
			{meta.count !== undefined && (
				<Box>
					<SectionLabel>Assigned To</SectionLabel>
					<Typography variant="body2">
						{String(meta.count)} lead
						{Number(meta.count) !== 1 ? "s" : ""}
					</Typography>
				</Box>
			)}
			{leadIds.length > 0 && (
				<Box>
					<SectionLabel>Total Affected</SectionLabel>
					<Typography variant="body2">
						{leadIds.length} lead{leadIds.length !== 1 ? "s" : ""}
					</Typography>
				</Box>
			)}
		</Stack>
	),

	[activityLogActions.LEAD_STAGE_CHANGED]: (meta, leadIds) => {
		const from = Number(meta.from);
		const to = Number(meta.to);
		const fwd = to > from;
		return (
			<Stack spacing={2}>
				<Box>
					<SectionLabel>Stage Movement</SectionLabel>
					<Stack
						direction="row"
						alignItems="center"
						spacing={1.5}
						mt={0.5}
					>
						<Chip
							label={`Stage ${from}`}
							size="small"
							variant="outlined"
							sx={{ borderRadius: "100px", fontWeight: 700 }}
						/>
						{fwd ? (
							<ArrowForwardIcon
								sx={{ color: "#2563eb", fontSize: 16 }}
							/>
						) : (
							<ArrowBackIcon
								sx={{ color: "#ea580c", fontSize: 16 }}
							/>
						)}
						<Chip
							label={`Stage ${to}`}
							size="small"
							sx={{
								borderRadius: "100px",
								fontWeight: 700,
								bgcolor: fwd ? "#eff6ff" : "#fff7ed",
								color: fwd ? "#2563eb" : "#ea580c",
							}}
						/>
					</Stack>
				</Box>
				{meta.count !== undefined && (
					<Box>
						<SectionLabel>
							Leads {fwd ? "Moved" : "Moved Back"}
						</SectionLabel>
						<Typography variant="body2">
							{String(meta.count)} lead
							{Number(meta.count) !== 1 ? "s" : ""}
						</Typography>
					</Box>
				)}
				{leadIds.length > 0 && (
					<Box>
						<SectionLabel>Total Affected</SectionLabel>
						<Typography variant="body2">
							{leadIds.length} lead
							{leadIds.length !== 1 ? "s" : ""}
						</Typography>
					</Box>
				)}
			</Stack>
		);
	},
};

const RightPanel = ({
	log,
	onClose,
}: {
	log: ActivityLog;
	onClose: () => void;
}) => {
	const cfg = ACTION_CONFIG[log.action] ?? {
		color: "#4F46E5",
		Icon: HistoryIcon,
	};
	const { Icon } = cfg;
	const render = renderers[log.action];

	return (
		<Box
			sx={{
				width: "48%",
				flexShrink: 0,
				borderLeft: "1px solid #e2e8f0",
				overflowY: "auto",
				bgcolor: "#fff",
			}}
		>
			<Box sx={{ px: 3, py: 2 }}>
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
								width: 36,
								height: 36,
								borderRadius: "50%",
								bgcolor: `${cfg.color}15`,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								flexShrink: 0,
							}}
						>
							<Icon sx={{ fontSize: 18, color: cfg.color }} />
						</Box>
						<Box>
							<Typography
								variant="subtitle2"
								fontWeight={700}
								sx={{ color: "#1e293b", lineHeight: 1.3 }}
							>
								{log.summary}
							</Typography>
							<Typography
								variant="caption"
								sx={{ color: "#64748b" }}
							>
								By {log.createdBy?.firstName}{" "}
								{log.createdBy?.lastName ?? ""}
							</Typography>
						</Box>
					</Stack>
					<IconButton
						size="small"
						onClick={onClose}
						sx={{ mt: -0.5 }}
					>
						<CloseIcon sx={{ fontSize: 16 }} />
					</IconButton>
				</Stack>
			</Box>

			<Box sx={{ px: 3, py: 2 }}>
				{render ? (
					render(log.metadata ?? {}, log.leadIds ?? [])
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
		</Box>
	);
};

export default function ActivityModal({ open, onClose, campaignId }: Props) {
	const [logs, setLogs] = useState<ActivityLog[]>([]);
	const [loading, setLoading] = useState(false);
	const [page, setPage] = useState(1);
	const [hasMore, setHasMore] = useState(true);
	const [selected, setSelected] = useState<ActivityLog | null>(null);

	const fetchLogs = useCallback(
		async (p: number, reset = false) => {
			if (!campaignId) return;
			setLoading(true);
			try {
				const res = await apiClient.get(
					`/api/campaigns/${campaignId}/activity`,
					{ params: { page: p, limit: 20 } }
				);
				const data: ActivityLog[] = res.data.data ?? [];
				setLogs(prev => (reset ? data : [...prev, ...data]));
				setHasMore(p < (res.data.pagination?.pages ?? 1));
			} catch {
				// silent
			} finally {
				setLoading(false);
			}
		},
		[campaignId]
	);

	useEffect(() => {
		if (!open) return;
		setLogs([]);
		setPage(1);
		setSelected(null);
		fetchLogs(1, true);
	}, [open, campaignId]);

	const grouped = groupLogs(logs);

	return (
		<Dialog
			open={open}
			onClose={onClose}
			fullWidth
			maxWidth="md"
			slotProps={{
				paper: {
					sx: {
						borderRadius: 2,
						height: "85vh",
						overflow: "hidden",
					},
				},
			}}
		>
			<Box
				sx={{
					px: 2.5,
					py: 1.5,
					borderBottom: "1px solid #e2e8f0",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					bgcolor: "#fff",
				}}
			>
				<Stack direction="row" alignItems="center" spacing={1}>
					<HistoryIcon sx={{ fontSize: 18, color: "#4F46E5" }} />
					<Typography variant="subtitle1" fontWeight={700}>
						Activity
					</Typography>
				</Stack>
				<IconButton size="small" onClick={onClose}>
					<CloseIcon sx={{ fontSize: 18 }} />
				</IconButton>
			</Box>

			<DialogContent sx={{ p: 0, display: "flex", overflow: "hidden" }}>
				<Box
					sx={{
						flex: 1,
						overflowY: "auto",
						bgcolor: "#fff",
						minWidth: 0,
					}}
				>
					{loading && logs.length === 0 ? (
						<Stack
							alignItems="center"
							justifyContent="center"
							height="100%"
						>
							<CircularProgress size={24} />
						</Stack>
					) : logs.length === 0 ? (
						<Stack
							alignItems="center"
							justifyContent="center"
							height="100%"
							spacing={1}
						>
							<HistoryIcon
								sx={{ fontSize: 40, color: "#e2e8f0" }}
							/>
							<Typography variant="body2" color="text.secondary">
								No activity yet
							</Typography>
						</Stack>
					) : (
						<Box sx={{ py: 1 }}>
							{Object.entries(grouped).map(
								([monthLabel, monthLogs]) => {
									return (
										<Box key={monthLabel}>
											<Stack
												direction="row"
												alignItems="center"
												spacing={0.75}
												sx={{ px: 3, py: 1.5 }}
											>
												<CalendarMonthOutlinedIcon
													sx={{
														fontSize: 15,
														color: "#4F46E5",
													}}
												/>
												<Typography
													variant="caption"
													sx={{
														fontWeight: 700,
														fontSize: 12,
														color: "#4F46E5",
														letterSpacing: 0.3,
													}}
												>
													{monthLabel}
												</Typography>
											</Stack>

											{monthLogs.map(log => {
												const cfg = ACTION_CONFIG[
													log.action
												] ?? {
													color: "#4F46E5",
													Icon: HistoryIcon,
												};
												const { Icon } = cfg;
												const isSelected =
													selected?._id === log._id;

												return (
													<Box
														key={log._id}
														onClick={() =>
															setSelected(prev =>
																prev?._id ===
																log._id
																	? null
																	: log
															)
														}
														sx={{
															display: "flex",
															alignItems:
																"center",
															px: 3,
															py: 1.25,
															cursor: "pointer",
															gap: 0,
															"&:hover .row-pill":
																{
																	bgcolor:
																		"#f8fafc",
																},
														}}
													>
														<Typography
															variant="caption"
															sx={{
																width: 90,
																flexShrink: 0,
																color: "#94a3b8",
																fontSize: 11,
																fontVariantNumeric:
																	"tabular-nums",
															}}
														>
															{formatTimestamp(
																log.createdAt
															)}
														</Typography>
														<Box
															sx={{
																width: 24,
																height: 1,
																bgcolor:
																	"#e2e8f0",
																flexShrink: 0,
															}}
														/>

														<Stack
															className="row-pill"
															direction="row"
															alignItems="center"
															spacing={1}
															sx={{
																flex: 1,
																minWidth: 0,
																px: 1.5,
																py: 0.75,
																borderRadius: 1.5,
																bgcolor:
																	isSelected
																		? `${cfg.color}12`
																		: "transparent",
																border: isSelected
																	? `1px solid ${cfg.color}30`
																	: "1px solid transparent",
																transition:
																	"all 0.15s ease",
															}}
														>
															<Box
																sx={{
																	width: 28,
																	height: 28,
																	borderRadius:
																		"50%",
																	bgcolor: `${cfg.color}15`,
																	display:
																		"flex",
																	alignItems:
																		"center",
																	justifyContent:
																		"center",
																	flexShrink: 0,
																}}
															>
																<Icon
																	sx={{
																		fontSize: 14,
																		color: cfg.color,
																	}}
																/>
															</Box>
															<Typography
																variant="body2"
																noWrap
																sx={{
																	fontSize: 13,
																	fontWeight:
																		isSelected
																			? 600
																			: 400,
																	color: isSelected
																		? cfg.color
																		: "#334155",
																}}
															>
																{log.summary}
															</Typography>
														</Stack>
													</Box>
												);
											})}
										</Box>
									);
								}
							)}
							{hasMore && (
								<Box
									sx={{
										display: "flex",
										justifyContent: "center",
										py: 2,
									}}
								>
									<Button
										size="small"
										variant="text"
										disabled={loading}
										onClick={() => {
											const next = page + 1;
											setPage(next);
											fetchLogs(next);
										}}
										startIcon={
											loading ? (
												<CircularProgress size={12} />
											) : undefined
										}
										sx={{ color: "#64748b", fontSize: 12 }}
									>
										{loading ? "Loading..." : "Load more"}
									</Button>
								</Box>
							)}
						</Box>
					)}
				</Box>

				{selected && (
					<RightPanel
						log={selected}
						onClose={() => setSelected(null)}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}
