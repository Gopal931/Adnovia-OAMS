import React, {
	useEffect,
	useRef,
	useState,
	useCallback,
	type ElementType,
	type ReactNode,
} from "react";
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
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import apiClient from "../config/axios";
import {
	leadActivityActions,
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
import { useAuth } from "../contexts/AuthContext";
import { usePageFilters } from "../hooks/usePageFilters";
import type {
	ActivityLead,
	ActivityLog,
	ActivityMonth,
	ChangedField,
	UserOption,
} from "../types/index";
import FieldDiffRow from "../component/Activity/FieldDiffRow";
import LeadCard from "../component/Activity/LeadCard";
import UploadSummaryBar from "../component/Activity/UploadSummaryBar";

const getMonthLabel = (year: number, month: number) =>
	`${MONTH_NAMES[month - 1]} ${year}`;

const ACTION_CONFIG: Record<number, { color: string; Icon: ElementType }> = {
	[leadActivityActions.LEAD_UPLOADED]: {
		color: "#059669",
		Icon: CloudUploadOutlinedIcon,
	},
	[leadActivityActions.LEAD_UPDATED]: {
		color: "#7c3aed",
		Icon: EditNoteOutlinedIcon,
	},
	[leadActivityActions.LEAD_MOVED]: {
		color: "#2563eb",
		Icon: SwapVertOutlinedIcon,
	},
	[leadActivityActions.LEAD_GLOBALLY_DELETED]: {
		color: "#dc2626",
		Icon: DeleteOutlineIcon,
	},
};

const getLogCfg = (log: ActivityLog) =>
	ACTION_CONFIG[log.action] ?? {
		color: theme.palette.primary.main,
		Icon: HistoryIcon,
	};

const LeadActivityLeadsList = ({
	logId,
	type = "saved",
}: {
	logId: string;
	type?: "saved" | "failed" | "skipped";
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
					`/api/lead-activity/${logId}/leads`,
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
		[logId, type, showNotification]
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
					return (
						<LeadCard
							key={lead._id ?? i}
							name={lead.name}
							studentMobile={lead.studentMobile}
							parentMobile={lead.parentMobile}
							whatsappNumber={lead.whatsappNumber}
							failedReason={lead.failedReason}
							isFailed={lead.isFailed}
							size="small"
						/>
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

const MovedLeadsSummary = ({
	campaign,
	count,
	skippedCount,
	showLeads,
	onToggle,
}: {
	campaign?: {
		campaignName: string;
		campaignStatus: string;
		campaignType: string;
	} | null;
	count: number;
	skippedCount: number;
	showLeads: boolean;
	onToggle: () => void;
}) => (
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
				sx={{ fontSize: 12, color: "text.secondary", fontWeight: 500 }}
			>
				Moved Leads
			</Typography>
			<Stack direction="row" alignItems="center" spacing={1}>
				<Stack direction="row" alignItems="center" spacing={1}>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "primary.main",
						}}
					>
						{count} moved
					</Typography>

					{skippedCount > 0 && (
						<Typography
							sx={{
								fontSize: 12,
								fontWeight: 700,
								color: "warning.dark",
							}}
						>
							• {skippedCount} skipped
						</Typography>
					)}
				</Stack>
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

const renderers: Record<number, (meta: Record<string, unknown>) => ReactNode> =
	{
		[leadActivityActions.LEAD_UPLOADED]: () => null,

		[leadActivityActions.LEAD_UPDATED]: meta => {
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
				if (key === "leadStatus")
					return callingStatusNumToStr[Number(val)] ?? String(val);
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

		[leadActivityActions.LEAD_GLOBALLY_DELETED]: meta => {
			const lead = meta.lead as
				| {
						name: string;
						studentMobile?: string | null;
						parentMobile?: string | null;
						whatsappNumber?: string | null;
				  }
				| undefined;
			const totalCampaignsRemoved = Number(
				meta.totalCampaignsRemoved ?? 0
			);
			const removedCampaigns = meta.removedCampaigns as
				| {
						_id: string;
						campaignName: string;
						campaignStatus: string;
						campaignType: string;
				  }[]
				| undefined;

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
										color: "error.dark",
									}}
								>
									Removed from {totalCampaignsRemoved}{" "}
									Campaign
									{totalCampaignsRemoved !== 1 ? "s" : ""}
								</Typography>
							</Box>

							{removedCampaigns && removedCampaigns.length > 0 ? (
								<Stack spacing={0.75}>
									{removedCampaigns.map(
										(c: {
											_id: string;
											campaignName: string;
											campaignStatus: string;
											campaignType: string;
										}) => (
											<Box
												key={c._id}
												sx={{
													px: 2,
													py: 1.25,
													border: "1px solid",
													borderColor: "error.light",
													borderRadius: 1,
													display: "flex",
													alignItems: "center",
													justifyContent:
														"space-between",
												}}
											>
												<Typography
													sx={{
														fontSize: 12,
														fontWeight: 600,
														color: "text.primary",
													}}
												>
													{c.campaignName}
												</Typography>
												<Stack
													direction="row"
													spacing={0.75}
													alignItems="center"
												>
													<Chip
														label={c.campaignType}
														size="small"
														sx={{
															height: 16,
															fontSize: 9,
															fontWeight: 700,
															bgcolor:
																"background.default",
															borderRadius:
																"100px",
														}}
													/>
													<Box
														sx={{
															width: 6,
															height: 6,
															borderRadius: "50%",
															bgcolor:
																c.campaignStatus ===
																"Active"
																	? "success.main"
																	: "text.disabled",
														}}
													/>
												</Stack>
											</Box>
										)
									)}
								</Stack>
							) : (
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
										Campaigns removed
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
					)}
				</Stack>
			);
		},
	};

const MonthSection = ({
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
				const res = await apiClient.get(`/api/lead-activity`, {
					params: {
						page: p,
						limit: 20,
						month,
						year,
						...(actionFilter && { action: actionFilter }),
						...(createdByFilter && { createdBy: createdByFilter }),
						...(startDate && { startDate }),
						...(endDate && { endDate }),
					},
				});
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
			month,
			year,
			actionFilter,
			createdByFilter,
			startDate,
			endDate,
			showNotification,
		]
	);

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
	activeLeadType,
	setActiveLeadType,
}: {
	log: ActivityLog | null;
	detailLog: ActivityLog | null;
	detailLoading: boolean;
	onClose: () => void;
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

	const isUploadAction =
		renderLog?.action === leadActivityActions.LEAD_UPLOADED;
	const isMovedAction = renderLog?.action === leadActivityActions.LEAD_MOVED;

	const totalCreated = Number(renderLog?.metadata?.totalCreated ?? 0);
	const totalFailed = Number(renderLog?.metadata?.totalFailed ?? 0);

	const movedCount = Number(
		renderLog?.metadata?.totalMoved ?? renderLog?.metadata?.count ?? 0
	);
	const skippedCount = Number(renderLog?.metadata?.totalSkipped ?? 0);
	const campaign = renderLog?.metadata?.campaign as
		| {
				campaignName: string;
				campaignStatus: string;
				campaignType: string;
		  }
		| undefined;

	const [showMovedLeads, setShowMovedLeads] = useState(false);

	const [showSkippedLeads, setShowSkippedLeads] = useState(false);

	const handleToggleMovedLeads = () => {
		setShowMovedLeads(prev => {
			const next = !prev;

			if (next) {
				setShowSkippedLeads(false);
			}

			return next;
		});
	};

	const handleToggleSkippedLeads = () => {
		setShowSkippedLeads(prev => {
			const next = !prev;

			if (next) {
				setShowMovedLeads(false);
			}

			return next;
		});
	};
	return (
		<Box
			sx={{
				position: "fixed",
				top: TOPBAR_HEIGHT,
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
							<UploadSummaryBar
								totalSaved={totalCreated}
								totalFailed={totalFailed}
								activeLeadType={activeLeadType}
								setActiveLeadType={setActiveLeadType}
							/>
						</Box>
					)}

					{isMovedAction && !detailLoading && (
						<Box
							sx={{
								px: 2.5,
								py: 1.5,
								borderBottom: "1px solid",
								borderColor: "divider",
								flexShrink: 0,
							}}
						>
							<Stack spacing={1.5}>
								<MovedLeadsSummary
									campaign={campaign}
									count={movedCount}
									skippedCount={0}
									showLeads={showMovedLeads}
									onToggle={handleToggleMovedLeads}
								/>

								{skippedCount > 0 && (
									<Box
										onClick={handleToggleSkippedLeads}
										sx={{
											px: 2,
											py: 2,
											borderRadius: 1,
											border: "1px solid",
											borderColor: showSkippedLeads
												? "warning.main"
												: "divider",
											bgcolor: "background.default",
											display: "flex",
											alignItems: "center",
											justifyContent: "space-between",
											cursor: "pointer",
											transition: "all 0.15s",
											"&:hover": {
												borderColor: "warning.main",
											},
										}}
									>
										<Typography
											sx={{
												fontSize: 12,
												color: "text.secondary",
												fontWeight: 500,
											}}
										>
											Skipped Leads (Already in campaign)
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
													color: "warning.dark",
												}}
											>
												{skippedCount} skipped
											</Typography>

											<ExpandMoreIcon
												sx={{
													fontSize: 14,
													color: "warning.dark",
													transform: showSkippedLeads
														? "rotate(180deg)"
														: "none",
													transition:
														"transform 0.2s",
												}}
											/>
										</Stack>
									</Box>
								)}
							</Stack>
						</Box>
					)}

					{/* scrollable body */}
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
								<LeadActivityLeadsList
									logId={renderLog!._id}
									type={activeLeadType}
									label={
										activeLeadType === "saved"
											? "Uploaded Leads"
											: "Failed Leads"
									}
								/>
							) : null
						) : isMovedAction ? (
							<Stack spacing={2}>
								{render && render(renderLog!.metadata ?? {})}
								<Stack spacing={2}>
									{showMovedLeads && (
										<Box>
											<Typography
												sx={{
													fontSize: 11,
													fontWeight: 700,
													color: "primary.main",
													mb: 1,
													textTransform: "uppercase",
													letterSpacing: 0.6,
												}}
											>
												Moved Leads
											</Typography>

											<LeadActivityLeadsList
												logId={renderLog!._id}
												type="saved"
												label="Moved Leads"
											/>
										</Box>
									)}

									{showSkippedLeads && skippedCount > 0 && (
										<Box>
											<Typography
												sx={{
													fontSize: 11,
													fontWeight: 700,
													color: "warning.dark",
													mb: 1,
													textTransform: "uppercase",
													letterSpacing: 0.6,
												}}
											>
												Skipped Leads
											</Typography>

											<LeadActivityLeadsList
												logId={renderLog!._id}
												type="skipped"
												label="Skipped Leads"
											/>
										</Box>
									)}
								</Stack>
							</Stack>
						) : render ? (
							render(renderLog!.metadata ?? {})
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

const defaultFilters = {
	actionFilter: "",
	createdByFilter: "",
	startDate: "",
	endDate: "",
};

export default function LeadActivity() {
	const { showNotification } = useNotification();
	const { user } = useAuth();

	const [months, setMonths] = useState<ActivityMonth[]>([]);
	const [monthsLoading, setMonthsLoading] = useState(false);
	const [selected, setSelected] = useState<ActivityLog | null>(null);
	const [detailLog, setDetailLog] = useState<ActivityLog | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [activeLeadType, setActiveLeadType] = useState<
		"saved" | "failed" | null
	>(null);

	const [userOptions, setUserOptions] = useState<UserOption[]>([]);
	const [usersLoading, setUsersLoading] = useState(false);
	const [userPage, setUserPage] = useState(1);
	const [userHasMore, setUserHasMore] = useState(false);
	const usersFetchedRef = useRef(false);

	const { filters, setFilters, resetFilters } = usePageFilters(
		"lead-activity",
		defaultFilters
	);

	const actionFilter = filters.actionFilter ?? "";
	const createdByFilter = filters.createdByFilter ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const fetchMonths = useCallback(async () => {
		setMonthsLoading(true);
		try {
			const res = await apiClient.get(`/api/lead-activity/months`, {
				params: {
					...(actionFilter && { action: actionFilter }),
					...(createdByFilter && { createdBy: createdByFilter }),
					...(startDate && { startDate }),
					...(endDate && { endDate }),
				},
			});
			setMonths(res.data.data ?? []);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setMonthsLoading(false);
		}
	}, [actionFilter, createdByFilter, startDate, endDate, showNotification]);

	useEffect(() => {
		setSelected(null);
		setDetailLog(null);
		setActiveLeadType(null);
		fetchMonths();
	}, [actionFilter, createdByFilter, startDate, endDate, fetchMonths]);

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
					`/api/lead-activity/${log._id}`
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
		[selected, showNotification]
	);

	const fetchUsers = useCallback(
		async (p: number, reset = false) => {
			if (usersLoading) return;
			setUsersLoading(true);
			try {
				const res = await apiClient.get(`/api/users/get-users`, {
					params: { page: p, limit: 10 },
				});
				const data: UserOption[] = res.data.data ?? [];
				setUserOptions(prev => (reset ? data : [...prev, ...data]));
				setUserHasMore(p < (res.data.pagination?.pages ?? 1));
				setUserPage(p);
			} catch {
				if (reset) usersFetchedRef.current = false;
			} finally {
				setUsersLoading(false);
			}
		},
		[usersLoading]
	);

	const handleUsersOpen = useCallback(() => {
		if (!usersFetchedRef.current) {
			usersFetchedRef.current = true;
			fetchUsers(1, true);
		}
	}, [fetchUsers]);
	const createdByOptions: UserOption[] = [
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
		...userOptions.filter(u => u._id !== user?._id),
	];

	const hasFilters = !!(
		actionFilter ||
		createdByFilter ||
		startDate ||
		endDate
	);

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
			}}
		>
			<Box sx={{ flexShrink: 0, bgcolor: "background.default" }}>
				<Box sx={{ px: 3 }}>
					<Typography
						variant="h6"
						fontWeight={700}
						sx={{ fontSize: { xs: 15, sm: 17 } }}
					>
						Lead Activity
					</Typography>
					<Typography
						variant="body2"
						color="text.secondary"
						sx={{ mt: 0.25, fontSize: 13 }}
					>
						Global log of all lead-related actions across the
						platform
					</Typography>
				</Box>

				<Box
					sx={{
						px: 3,
						py: 1.5,
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
							md: "2fr 1.5fr 1fr 1fr auto",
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
								const options = [
									{
										label: "Leads Uploaded",
										value: String(
											leadActivityActions.LEAD_UPLOADED
										),
									},
									{
										label: "Lead Updated",
										value: String(
											leadActivityActions.LEAD_UPDATED
										),
									},
									{
										label: "Lead Moved to Campaign",
										value: String(
											leadActivityActions.LEAD_MOVED
										),
									},
									{
										label: "Lead Globally Deleted",
										value: String(
											leadActivityActions.LEAD_GLOBALLY_DELETED
										),
									},
								];
								return (
									options.find(o => o.value === selected)
										?.label ?? selected
								);
							}}
							onChange={e =>
								setFilters({ actionFilter: e.target.value })
							}
							MenuProps={{
								PaperProps: { style: { maxHeight: 300 } },
							}}
						>
							<MenuItem value="">All Activities</MenuItem>
							<MenuItem
								value={String(
									leadActivityActions.LEAD_UPLOADED
								)}
							>
								Leads Uploaded
							</MenuItem>
							<MenuItem
								value={String(leadActivityActions.LEAD_UPDATED)}
							>
								Lead Updated
							</MenuItem>
							<MenuItem
								value={String(leadActivityActions.LEAD_MOVED)}
							>
								Lead Moved to Campaign
							</MenuItem>
							<MenuItem
								value={String(
									leadActivityActions.LEAD_GLOBALLY_DELETED
								)}
							>
								Lead Globally Deleted
							</MenuItem>
						</Select>
					</FormControl>

					<Autocomplete
						onOpen={handleUsersOpen}
						options={createdByOptions}
						loading={usersLoading}
						size="small"
						getOptionLabel={opt =>
							`${opt.firstName} ${opt.lastName ?? ""}`.trim()
						}
						isOptionEqualToValue={(opt, val) => opt._id === val._id}
						filterOptions={(options, { inputValue }) => {
							if (!inputValue) return options;
							return options.filter(opt =>
								`${opt.firstName} ${opt.lastName ?? ""}`
									.toLowerCase()
									.includes(inputValue.toLowerCase())
							);
						}}
						ListboxProps={{
							onScroll: (event: React.SyntheticEvent) => {
								const el =
									event.currentTarget as HTMLUListElement;
								if (
									el.scrollTop + el.clientHeight >=
										el.scrollHeight - 50 &&
									userHasMore &&
									!usersLoading
								) {
									fetchUsers(userPage + 1);
								}
							},
						}}
						renderInput={params => (
							<TextField
								{...params}
								label="Created By"
								slotProps={{
									input: {
										...params.InputProps,
										endAdornment: (
											<>
												{usersLoading ? (
													<CircularProgress
														size={16}
													/>
												) : null}
												{params.InputProps.endAdornment}
											</>
										),
									},
								}}
							/>
						)}
						value={
							createdByOptions.find(
								c => c._id === createdByFilter
							) || { _id: "", firstName: "All", lastName: "" }
						}
						onChange={(_, val) =>
							setFilters({ createdByFilter: val?._id || "" })
						}
						onInputChange={(_, value, reason) => {
							if (reason === "clear" || value === "") {
								setFilters({ createdByFilter: "" });
							}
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
				</Box>
			</Box>

			<Box
				sx={{
					flex: 1,
					overflowY: "auto",
					pl: 3,
					pt: 2,
					width: "100%",
				}}
			>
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
						{months.map((m, index) => (
							<MonthSection
								key={`${m.year}-${m.month}`}
								index={index}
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
			/>
		</Box>
	);
}
