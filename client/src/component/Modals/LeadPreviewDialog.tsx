import { useState, useEffect, useCallback, useRef } from "react";
import {
	Avatar,
	Box,
	Chip,
	CircularProgress,
	Collapse,
	Dialog,
	Divider,
	IconButton,
	Stack,
	Tab,
	Tabs,
	Typography,
	Tooltip,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import LocationCityOutlinedIcon from "@mui/icons-material/LocationCityOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import CabinOutlinedIcon from "@mui/icons-material/CabinOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import SourceOutlinedIcon from "@mui/icons-material/SourceOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import { callingStatusNumToStr } from "../../constants/index";
import apiClient from "../../config/axios";
import {
	leadStatusColor,
	stageLabel,
	formatDate,
	getErrorMessage,
	formatDateTime,
} from "../common/index";
import Skeleton from "@mui/material/Skeleton";
import { fallbackImage } from "../../utils";
import { useNotification } from "../../contexts/NotificationContext";
import type { CallLog, CallerHistoryEntry, LeadDetail } from "../../types";

type Props = {
	open: boolean;
	onClose: () => void;
	leadId: string | null;
	campaignId?: string | null;
	showHistory?: boolean;
};

const boolDisplay = (val?: boolean) => {
	if (val === undefined || val === null)
		return { text: "N/A", color: "text.secondary" as const };
	return val
		? { text: "Yes", color: "success.main" as const }
		: { text: "No", color: "error.main" as const };
};

const CALL_LOGS_PER_PAGE = 10;
const CALLER_HISTORY_PER_PAGE = 5;

const SectionLabel = ({
	children,
	sx,
}: {
	children: string;
	sx?: SxProps<Theme>;
}) => (
	<Typography
		variant="overline"
		fontWeight={600}
		sx={{
			fontSize: "0.68rem",
			display: "block",
			mb: 1,
			...sx,
		}}
	>
		{children}
	</Typography>
);

const ContactCard = ({
	icon,
	label,
	value,
	iconBg,
	iconColor,
}: {
	icon: React.ReactNode;
	label: string;
	value?: string;
	iconBg: string;
	iconColor: string;
}) => (
	<Box
		sx={{
			display: "flex",
			alignItems: "center",
			gap: 1.5,
			p: 1.5,
			borderRadius: 1,
			bgcolor: "background.default",
			border: "1px solid",
			borderColor: "divider",
			transition: "border-color 0.15s",
			"&:hover": { borderColor: "primary.light" },
		}}
	>
		<Box
			sx={{
				width: 36,
				height: 36,
				borderRadius: "50%",
				bgcolor: iconBg,
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				flexShrink: 0,
				color: iconColor,
			}}
		>
			{icon}
		</Box>
		<Box sx={{ minWidth: 0 }}>
			<Typography
				variant="caption"
				color="text.secondary"
				sx={{ display: "block", lineHeight: 1.2 }}
			>
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={600} noWrap>
				{value || "N/A"}
			</Typography>
		</Box>
	</Box>
);

const InfoField = ({
	icon,
	label,
	value,
	valueColor,
	fullWidth = false,
}: {
	icon: React.ReactNode;
	label: string;
	value?: React.ReactNode;
	valueColor?: string;
	fullWidth?: boolean;
}) => {
	const hasDisplayValue =
		value !== undefined &&
		value !== null &&
		!(typeof value === "string" && value.trim() === "");
	const displayValue = hasDisplayValue ? value : "N/A";
	const [expanded, setExpanded] = useState(false);
	const textRef = useRef<HTMLDivElement>(null);
	const [isOverflowing, setIsOverflowing] = useState(false);

	useEffect(() => {
		if (textRef.current) {
			setIsOverflowing(
				textRef.current.scrollHeight > textRef.current.clientHeight
			);
		}
	}, [displayValue]);

	return (
		<Box
			sx={{
				display: "flex",
				alignItems: "flex-start",
				gap: 1.25,
				p: 1.5,
				borderRadius: 1,
				bgcolor: "background.default",
				border: "1px solid",
				borderColor: "divider",
				...(fullWidth && { gridColumn: "1 / -1" }),
			}}
		>
			<Box
				sx={{
					color: "text.disabled",
					flexShrink: 0,
					mt: 0.15,
					display: "flex",
				}}
			>
				{icon}
			</Box>
			<Box sx={{ minWidth: 0 }}>
				<Typography
					variant="caption"
					color="text.secondary"
					sx={{ display: "block", lineHeight: 1.3, mb: 0.3 }}
				>
					{label}
				</Typography>
				<Typography
					ref={textRef}
					variant="body2"
					fontWeight={600}
					color={valueColor ?? "text.primary"}
					sx={{
						display: "-webkit-box",
						WebkitLineClamp: expanded ? "unset" : 3,
						WebkitBoxOrient: "vertical",
						overflow: "hidden",
						wordBreak: "break-word",
					}}
				>
					{displayValue}
				</Typography>
				{isOverflowing && (
					<Typography
						onClick={() => setExpanded(prev => !prev)}
						sx={{
							fontSize: 12,
							color: "primary.main",
							cursor: "pointer",
							mt: 0.4,
							fontWeight: 600,
						}}
					>
						{expanded ? "Show less" : "Show more"}
					</Typography>
				)}
			</Box>
		</Box>
	);
};

const CallDetailTag = ({ label, value }: { label: string; value?: string }) => {
	const [expanded, setExpanded] = useState(false);
	const textRef = useRef<HTMLDivElement>(null);
	const [isOverflowing, setIsOverflowing] = useState(false);
	useEffect(() => {
		if (textRef.current) {
			setIsOverflowing(
				textRef.current.scrollHeight > textRef.current.clientHeight
			);
		}
	}, [value]);
	if (!value) return null;
	return (
		<Box
			sx={{
				p: 1.25,
				borderRadius: 1,
				bgcolor: "background.default",
				border: "1px solid",
				borderColor: "divider",
			}}
		>
			<Typography
				variant="caption"
				color="text.secondary"
				sx={{
					display: "block",
					fontSize: "0.70rem",
					mb: 0.25,
				}}
			>
				{label}
			</Typography>
			<Typography
				variant="body2"
				fontWeight={600}
				fontSize={13}
				ref={textRef}
				sx={{
					display: "-webkit-box",
					WebkitLineClamp: expanded ? "unset" : 3,
					WebkitBoxOrient: "vertical",
					overflow: "hidden",
					wordBreak: "break-word",
				}}
			>
				{value}
			</Typography>
			{isOverflowing && (
				<Typography
					onClick={() => setExpanded(prev => !prev)}
					sx={{
						fontSize: 12,
						color: "primary.main",
						cursor: "pointer",
						mt: 0.4,
						fontWeight: 600,
					}}
				>
					{expanded ? "Show less" : "Show more"}
				</Typography>
			)}
		</Box>
	);
};

const FollowUpDateTimeCard = ({ dateTime }: { dateTime: string }) => {
	const formatted = (() => {
		try {
			const d = new Date(dateTime);
			if (isNaN(d.getTime())) return "Invalid date";
			return d.toLocaleString("en-IN", {
				day: "2-digit",
				month: "short",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
				hour12: true,
			});
		} catch {
			return "Invalid date";
		}
	})();

	return (
		<Box
			sx={{
				p: 1.25,
				borderRadius: 1,
				bgcolor: "rgba(255, 167, 38, 0.06)",
				border: "1px solid",
				borderColor: "rgba(255, 167, 38, 0.4)",
			}}
		>
			<Stack direction="row" alignItems="center" spacing={0.75} mb={0.4}>
				<EventAvailableOutlinedIcon
					sx={{ fontSize: 13, color: "warning.main" }}
				/>
				<Typography
					variant="caption"
					fontWeight={700}
					color="warning.main"
					sx={{
						textTransform: "uppercase",
						fontSize: "0.62rem",
						letterSpacing: 0.8,
					}}
				>
					Follow-up Scheduled
				</Typography>
			</Stack>
			<Typography variant="body2" fontWeight={700} color="warning.dark">
				{formatted}
			</Typography>
		</Box>
	);
};

const LeadInfoSkeleton = () => (
	<Box sx={{ px: 3, py: 2.5 }}>
		<Stack spacing={3}>
			<Box>
				<Skeleton width={80} height={14} sx={{ mb: 1.5 }} />
				<Stack spacing={1}>
					{[0, 1, 2].map(i => (
						<Box
							key={i}
							sx={{
								display: "flex",
								alignItems: "center",
								gap: 1.5,
								p: 1.5,
								borderRadius: 2,
								border: "1px solid",
								borderColor: "divider",
							}}
						>
							<Skeleton
								variant="circular"
								width={36}
								height={36}
								sx={{ flexShrink: 0 }}
							/>
							<Box sx={{ flex: 1 }}>
								<Skeleton width="40%" height={12} />
								<Skeleton
									width="60%"
									height={16}
									sx={{ mt: 0.5 }}
								/>
							</Box>
						</Box>
					))}
				</Stack>
			</Box>

			<Divider />

			<Box>
				<Skeleton width={80} height={14} sx={{ mb: 1.5 }} />
				<Box
					sx={{
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
						},
						gap: 1,
					}}
				>
					{[0, 1, 2, 3, 4, 5, 6].map(i => (
						<Box
							key={i}
							sx={{
								p: 1.5,
								borderRadius: 2,
								border: "1px solid",
								borderColor: "divider",
								...(i === 2 ? { gridColumn: "1 / -1" } : {}),
							}}
						>
							<Skeleton width="50%" height={12} />
							<Skeleton
								width="70%"
								height={16}
								sx={{ mt: 0.5 }}
							/>
						</Box>
					))}
				</Box>
			</Box>

			<Divider />

			<Box>
				<Skeleton width={60} height={14} sx={{ mb: 1.5 }} />
				<Box
					sx={{
						display: "grid",
						gridTemplateColumns: {
							xs: "1fr",
							sm: "1fr 1fr",
						},
						gap: 1,
					}}
				>
					{[0, 1, 2, 3, 4].map(i => (
						<Box
							key={i}
							sx={{
								p: 1.5,
								borderRadius: 2,
								border: "1px solid",
								borderColor: "divider",
								...(i === 4 ? { gridColumn: "1 / -1" } : {}),
							}}
						>
							<Skeleton width="50%" height={12} />
							<Skeleton
								width="70%"
								height={16}
								sx={{ mt: 0.5 }}
							/>
						</Box>
					))}
				</Box>
			</Box>
		</Stack>
	</Box>
);

const CallLogsSkeleton = () => (
	<Box sx={{ px: 3, py: 2.5 }}>
		<Skeleton width={100} height={14} sx={{ mb: 2 }} />
		<Stack spacing={2}>
			{[0, 1, 2].map(i => (
				<Box
					key={i}
					sx={{
						borderRadius: 2.5,
						border: "1px solid",
						borderColor: "divider",
						overflow: "hidden",
						bgcolor: "background.paper",
					}}
				>
					<Box sx={{ px: 2, pt: 2, pb: 2 }}>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={1.25}
						>
							<Stack
								direction="row"
								alignItems="center"
								spacing={1}
							>
								<Skeleton
									variant="circular"
									width={32}
									height={32}
								/>
								<Skeleton width={100} height={16} />
							</Stack>
							<Stack
								direction="row"
								alignItems="center"
								spacing={1}
							>
								<Skeleton
									width={120}
									height={22}
									sx={{ borderRadius: "100px" }}
								/>
								<Skeleton width={80} height={14} />
							</Stack>
						</Stack>
						<Box
							sx={{
								p: 1.5,
								bgcolor: "background.default",
								borderRadius: 1.5,
								border: "1px solid",
								borderColor: "divider",
							}}
						>
							<Skeleton width="100%" height={14} />
							<Skeleton
								width="80%"
								height={14}
								sx={{ mt: 0.5 }}
							/>
							<Skeleton
								width="60%"
								height={14}
								sx={{ mt: 0.5 }}
							/>
						</Box>
					</Box>
				</Box>
			))}
		</Stack>
	</Box>
);

const LeadInfoTab = ({
	lead,
	leadId,
	showHistory,
	campaignId,
}: {
	lead: LeadDetail;
	leadId: string;
	showHistory: boolean;
	campaignId?: string | null;
}) => {
	const [callerHistoryExpanded, setCallerHistoryExpanded] = useState(false);
	const [callerHistory, setCallerHistory] = useState<CallerHistoryEntry[]>(
		[]
	);
	const [callerHistoryLoading, setCallerHistoryLoading] = useState(false);
	const [callerHistoryFetched, setCallerHistoryFetched] = useState(false);
	const [callerHistoryPage, setCallerHistoryPage] = useState(1);
	const [callerHistoryHasMore, setCallerHistoryHasMore] = useState(true);
	const callerHistorySentinelRef = useRef<HTMLDivElement>(null);
	const { showNotification } = useNotification();
	const engineering = boolDisplay(lead.interestedInEngineering);
	const bootcamp = boolDisplay(lead.bootCampAttended);

	const callerName = lead.assignedCaller?.firstName
		? [lead.assignedCaller.firstName, lead.assignedCaller.lastName]
				.filter(Boolean)
				.join(" ")
		: "Unassigned";

	const iconSx = { fontSize: 16 };

	const fetchCallerHistory = useCallback(
		async (page: number) => {
			setCallerHistoryLoading(true);
			try {
				const res = await apiClient.get(
					`/api/lead/${leadId}/caller-history`,
					{
						params: {
							page,
							limit: CALLER_HISTORY_PER_PAGE,
							...(campaignId ? { campaignId } : {}),
						},
					}
				);

				const newEntries = res.data.data ?? [];
				const pagination = res.data.pagination;

				if (page === 1) {
					setCallerHistory(newEntries);
				} else {
					setCallerHistory(prev => [...prev, ...newEntries]);
				}

				setCallerHistoryFetched(true);
				setCallerHistoryPage(page);
				setCallerHistoryHasMore(page < pagination.pages);
			} catch (error) {
				console.error("Failed to load caller history:", error);
				showNotification(getErrorMessage(error), "error");
			} finally {
				setCallerHistoryLoading(false);
			}
		},
		[leadId, showNotification]
	);

	useEffect(() => {
		setCallerHistoryExpanded(false);
		setCallerHistory([]);
		setCallerHistoryLoading(false);
		setCallerHistoryFetched(false);
		setCallerHistoryPage(1);
		setCallerHistoryHasMore(true);
	}, [leadId]);

	useEffect(() => {
		if (
			!callerHistoryExpanded ||
			!callerHistorySentinelRef.current ||
			callerHistoryLoading ||
			!callerHistoryHasMore
		) {
			return;
		}

		const observer = new IntersectionObserver(
			entries => {
				const [entry] = entries;
				if (!entry?.isIntersecting || callerHistoryLoading) {
					return;
				}
				fetchCallerHistory(callerHistoryPage + 1);
			},
			{
				root: null,
				rootMargin: "120px 0px",
				threshold: 0.1,
			}
		);

		observer.observe(callerHistorySentinelRef.current);
		return () => observer.disconnect();
	}, [
		callerHistoryExpanded,
		callerHistoryHasMore,
		callerHistoryLoading,
		callerHistoryPage,
		fetchCallerHistory,
	]);

	const handleCallerHistoryToggle = () => {
		const nextExpanded = !callerHistoryExpanded;
		setCallerHistoryExpanded(nextExpanded);
		if (nextExpanded && !callerHistoryFetched && !callerHistoryLoading) {
			fetchCallerHistory(1);
		}
	};

	return (
		<Box sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 1, sm: 2.5 } }}>
			<Stack spacing={3}>
				<Box>
					<SectionLabel>Contact</SectionLabel>
					<Stack spacing={1}>
						<ContactCard
							icon={<PhoneAndroidIcon sx={{ fontSize: 18 }} />}
							label="Student Mobile"
							value={lead.studentMobile}
							iconBg="rgba(25,118,210,0.1)"
							iconColor="#1976d2"
						/>
						<ContactCard
							icon={<PhoneOutlinedIcon sx={{ fontSize: 18 }} />}
							label="Parent Mobile"
							value={lead.parentMobile}
							iconBg="rgba(25,118,210,0.1)"
							iconColor="#1976d2"
						/>
						<ContactCard
							icon={<WhatsAppIcon sx={{ fontSize: 18 }} />}
							label="WhatsApp"
							value={lead.whatsappNumber}
							iconBg="rgba(37,211,102,0.12)"
							iconColor="#25d366"
						/>
					</Stack>
				</Box>

				<Divider />

				<Box>
					<SectionLabel>Academic</SectionLabel>
					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: {
								xs: "1fr",
								sm: "1fr 1fr",
							},
							gap: 1.5,
						}}
					>
						<InfoField
							icon={<AutoStoriesOutlinedIcon sx={iconSx} />}
							label="Class"
							value={
								lead.class ? `Class ${lead.class}` : undefined
							}
						/>
						<InfoField
							icon={<ScienceOutlinedIcon sx={iconSx} />}
							label="Stream"
							value={lead.stream}
						/>
						<InfoField
							icon={<SchoolOutlinedIcon sx={iconSx} />}
							label="School"
							value={lead.schoolName}
							fullWidth
						/>
						<InfoField
							icon={<EmojiEventsOutlinedIcon sx={iconSx} />}
							label="Marks"
							value={
								lead.marksObtained !== undefined
									? `${lead.marksObtained}%`
									: undefined
							}
							fullWidth
						/>
						<InfoField
							icon={<LocationCityOutlinedIcon sx={iconSx} />}
							label="City"
							value={lead.city}
							fullWidth
						/>
						<InfoField
							icon={<ScienceOutlinedIcon sx={iconSx} />}
							label="Engg. Interest"
							value={engineering.text}
							valueColor={engineering.color}
						/>
						<InfoField
							icon={<CabinOutlinedIcon sx={iconSx} />}
							label="Bootcamp"
							value={bootcamp.text}
							valueColor={bootcamp.color}
						/>
					</Box>
				</Box>

				<Divider />

				<Box>
					<SectionLabel>Other</SectionLabel>
					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: {
								xs: "1fr",
								sm: "1fr 1fr",
							},
							gap: 1.5,
						}}
					>
						{showHistory && (
							<InfoField
								icon={<SourceOutlinedIcon sx={iconSx} />}
								label="Source"
								value={lead.sourceOfLead}
							/>
						)}
						<InfoField
							icon={<CalendarTodayOutlinedIcon sx={iconSx} />}
							label="Date of Test"
							value={formatDate(lead.dateOfTest)}
							fullWidth={!showHistory}
						/>
						<InfoField
							icon={<PersonOutlinedIcon sx={iconSx} />}
							label="Contact Person"
							value={lead.contactPerson}
							fullWidth
						/>
						<InfoField
							icon={<PlaceOutlinedIcon sx={iconSx} />}
							label="Place of Test"
							value={lead.placeOfTest}
							fullWidth
						/>
						{showHistory && (
							<InfoField
								icon={
									<ManageAccountsOutlinedIcon sx={iconSx} />
								}
								label="Assigned Caller"
								value={callerName}
								fullWidth
							/>
						)}
					</Box>
				</Box>

				{showHistory && (
					<>
						<Divider />
						<Box>
							<Box
								sx={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									cursor: "pointer",
									py: 1,
									px: 0.5,
									borderRadius: 1,
									"&:hover": { bgcolor: "action.hover" },
								}}
								onClick={handleCallerHistoryToggle}
							>
								<Stack
									direction="row"
									alignItems="center"
									spacing={0.75}
								>
									<HistoryOutlinedIcon
										sx={{
											fontSize: 16,
											color: "text.secondary",
										}}
									/>
									<SectionLabel sx={{ mb: 0 }}>
										Caller History
									</SectionLabel>
								</Stack>
								<IconButton size="small">
									<ExpandMoreIcon
										sx={{
											transform: callerHistoryExpanded
												? "rotate(180deg)"
												: "rotate(0deg)",
											transition: "transform 0.2s",
										}}
									/>
								</IconButton>
							</Box>
							<Collapse in={callerHistoryExpanded}>
								<Box sx={{ mt: 1.5 }}>
									<Stack spacing={1.5}>
										{callerHistory.map((entry, index) => {
											const fromName = entry.callerFrom
												? [
														entry.callerFrom
															.firstName,
														entry.callerFrom
															.lastName,
													]
														.filter(Boolean)
														.join(" ")
												: "None";
											const toName = entry.callerTo
												? [
														entry.callerTo
															.firstName,
														entry.callerTo.lastName,
													]
														.filter(Boolean)
														.join(" ")
												: "None";
											const assignedByName =
												entry.assignedBy
													? [
															entry.assignedBy
																.firstName,
															entry.assignedBy
																.lastName,
														]
															.filter(Boolean)
															.join(" ")
													: "System";
											const historyTitle =
												entry.action === "assigned"
													? "Assigned to caller"
													: entry.action ===
														  "reassigned"
														? "Reassigned to another caller"
														: entry.action ===
															  "removed"
															? "Caller unassigned"
															: entry.stageFrom &&
																  entry.stageTo
																? `Lead moved from ${stageLabel(entry.stageFrom)} to ${stageLabel(entry.stageTo)}`
																: "Lead moved to another stage";
											const actorLabel =
												entry.action === "stage-moved"
													? "Moved By:"
													: "Assigned By:";

											return (
												<Box
													key={entry._id || index}
													sx={{
														p: 1.5,
														borderRadius: 1,
														border: "1px solid",
														borderColor: "divider",
														bgcolor:
															"background.default",
													}}
												>
													<Stack spacing={1}>
														<Box
															sx={{
																display: "flex",
																justifyContent:
																	"space-between",
																alignItems:
																	"center",
															}}
														>
															<Typography
																variant="body2"
																fontWeight={600}
															>
																{historyTitle}
															</Typography>
															<Typography
																variant="caption"
																color="text.secondary"
															>
																{formatDateTime(
																	entry.timestamp
																)}
															</Typography>
														</Box>
														{entry.action !==
															"stage-moved" && (
															<Box
																sx={{
																	display:
																		"flex",
																	gap: 2,
																	flexWrap:
																		"wrap",
																}}
															>
																{entry.callerFrom && (
																	<Typography
																		variant="body2"
																		sx={{
																			textTransform:
																				"capitalize",
																		}}
																	>
																		<strong>
																			From:
																		</strong>{" "}
																		{
																			fromName
																		}
																	</Typography>
																)}
																{entry.callerTo && (
																	<Typography
																		variant="body2"
																		sx={{
																			textTransform:
																				"capitalize",
																		}}
																	>
																		<strong>
																			To:
																		</strong>{" "}
																		{toName}
																	</Typography>
																)}
															</Box>
														)}
														{entry.action ===
															"stage-moved" && (
															<Typography variant="body2">
																<strong>
																	Update:
																</strong>{" "}
																Caller
																unassigned after
																stage change
															</Typography>
														)}
														{entry.action ===
															"stage-moved" &&
															!entry.stageFrom &&
															entry.stage && (
																<Typography variant="body2">
																	<strong>
																		Previous
																		Stage:
																	</strong>{" "}
																	{stageLabel(
																		entry.stage
																	)}
																</Typography>
															)}
														{entry.stage &&
															entry.action !==
																"stage-moved" && (
																<Typography variant="body2">
																	<strong>
																		Stage:
																	</strong>{" "}
																	{stageLabel(
																		entry.stage
																	)}
																</Typography>
															)}
														<Typography
															variant="body2"
															sx={{
																textTransform:
																	"capitalize",
															}}
														>
															<strong>
																{actorLabel}
															</strong>{" "}
															{assignedByName}
														</Typography>
													</Stack>
												</Box>
											);
										})}
										{callerHistoryLoading && (
											<Box
												sx={{
													display: "flex",
													justifyContent: "center",
													py: 2,
												}}
											>
												<CircularProgress size={24} />
											</Box>
										)}
										{callerHistoryFetched &&
											!callerHistoryLoading &&
											callerHistory.length === 0 && (
												<Box
													sx={{
														py: 3,
														textAlign: "center",
													}}
												>
													<Typography
														variant="body2"
														color="text.secondary"
													>
														No caller history found.
													</Typography>
												</Box>
											)}
										{callerHistoryHasMore && (
											<Box
												ref={callerHistorySentinelRef}
												sx={{ height: 1 }}
											/>
										)}
									</Stack>
								</Box>
							</Collapse>
						</Box>
					</>
				)}
			</Stack>
		</Box>
	);
};

const CallLogsTab = ({
	callLogs,
	loading,
	hasMore,
	onLoadMore,
}: {
	callLogs: CallLog[];
	loading: boolean;
	hasMore: boolean;
	onLoadMore: () => void;
}) => {
	const currentAudioRef = useRef<HTMLAudioElement | null>(null);
	const [openIndex, setOpenIndex] = useState<number | null>(null);
	const sentinelRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!sentinelRef.current || loading || !hasMore) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting && !loading && hasMore) onLoadMore();
			},
			{ rootMargin: "100px 0px", threshold: 0.1 }
		);

		observer.observe(sentinelRef.current);
		return () => observer.disconnect();
	}, [loading, hasMore, onLoadMore]);

	if (callLogs.length === 0 && !loading) {
		return (
			<Box
				sx={{
					py: 10,
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: 1,
				}}
			>
				<Box
					sx={{
						width: 52,
						height: 52,
						borderRadius: "50%",
						bgcolor: "action.hover",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						mb: 0.5,
					}}
				>
					<HeadphonesOutlinedIcon
						sx={{ color: "text.disabled", fontSize: 24 }}
					/>
				</Box>
				<Typography
					variant="body2"
					color="text.secondary"
					fontWeight={600}
				>
					No call logs yet
				</Typography>
				<Typography variant="caption" color="text.disabled">
					Call logs will appear here once a call is made
				</Typography>
			</Box>
		);
	}

	return (
		<Box sx={{ px: { xs: 1.5, sm: 3 }, py: 2.5 }}>
			<Stack spacing={0}>
				{callLogs.map((log, i) => {
					const callerFirst = log.callerId?.firstName;
					const callerLast = log.callerId?.lastName;
					const callerName = log.callerId
						? [callerFirst, callerLast].filter(Boolean).join(" ")
						: "Unknown";
					const statusLabel =
						callingStatusNumToStr[log.leadStatusAfterCall] ?? "-";
					const statusColor = leadStatusColor(
						log.leadStatusAfterCall
					);
					const isOpen = openIndex === i;

					const detailFields = [
						{ label: "Call Picked By", value: log.callPickedBy },
						{ label: "Fee Discussion", value: log.feeDiscussion },
						{ label: "Program Details", value: log.programDetails },
						{ label: "Next Action", value: log.nextAction },
						{ label: "Scope of Degree", value: log.scopeOfDegree },
						{ label: "Campus Location", value: log.campusLocation },
						{ label: "USPs Explained", value: log.uspsExplained },
					].filter(f => Boolean(f.value));

					const showFollowUp =
						log.followUpDateTime != null &&
						log.followUpDateTime !== "";

					return (
						<Box
							key={log._id ?? i}
							sx={{ display: "flex", gap: { xs: 1, sm: 1.5 } }}
						>
							<Box
								sx={{
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									width: { xs: 28, sm: 36 },
									flexShrink: 0,
									pt: 1,
								}}
							>
								<Avatar
									src={fallbackImage({
										firstName: callerFirst ?? "",
										lastName:
											callerLast ?? callerFirst ?? "",
									})}
									sx={{
										width: { xs: 26, sm: 30 },
										height: { xs: 26, sm: 30 },
										flexShrink: 0,
										fontSize: { xs: 11, sm: 13 },
									}}
								/>
								{i < callLogs.length - 1 && (
									<Box
										sx={{
											width: "2px",
											flex: 1,
											bgcolor: "divider",
											mt: 0.75,
											mb: 0,
											minHeight: 16,
										}}
									/>
								)}
							</Box>

							<Box
								sx={{
									flex: 1,
									mb: 2,
									border: "1px solid",
									borderColor: "divider",
									borderRadius: 1,
									overflow: "hidden",
									bgcolor: "background.paper",
									minWidth: 0,
								}}
							>
								<Box
									onClick={() =>
										setOpenIndex(isOpen ? null : i)
									}
									sx={{
										display: "flex",
										alignItems: "flex-start",
										px: { xs: 1, sm: 1.5 },
										py: 1.25,
										cursor: "pointer",
										gap: 0.75,
										"&:hover": { bgcolor: "action.hover" },
									}}
								>
									<Box sx={{ flex: 1, minWidth: 0 }}>
										<Typography
											variant="body2"
											fontWeight={700}
											sx={{
												textTransform: "capitalize",
												overflow: "hidden",
												textOverflow: "ellipsis",
												whiteSpace: "nowrap",
												maxWidth: "100%",
												fontSize: { xs: 12, sm: 14 },
											}}
											title={callerName}
										>
											{callerName}
										</Typography>
										<Stack
											direction="row"
											alignItems="center"
											flexWrap="wrap"
											gap={0.5}
											mt={0.4}
										>
											{log.stage && (
												<Chip
													label={stageLabel(
														log.stage
													)}
													size="small"
													variant="outlined"
													sx={{
														height: 18,
														"& .MuiChip-label": {
															px: 0.6,
															fontSize: 10,
														},
													}}
												/>
											)}
											<Chip
												label={statusLabel}
												color={statusColor}
												size="small"
												sx={{
													height: 18,
													"& .MuiChip-label": {
														px: 0.6,
														fontSize: 10,
													},
												}}
											/>
											<Typography
												variant="caption"
												color="text.secondary"
												sx={{
													fontSize: {
														xs: 10,
														sm: 12,
													},
												}}
											>
												{formatDateTime(log.callDate)}
											</Typography>
										</Stack>
									</Box>

									<Box sx={{ flexShrink: 0, mt: 0.25 }}>
										<ExpandMoreIcon
											sx={{
												fontSize: { xs: 16, sm: 18 },
												color: "text.secondary",
												transform: isOpen
													? "rotate(180deg)"
													: "rotate(0deg)",
												transition: "transform 0.2s",
											}}
										/>
									</Box>
								</Box>

								<Collapse in={isOpen}>
									<Divider />
									<Box
										sx={{
											px: { xs: 1, sm: 1.5 },
											py: 1.5,
											display: "flex",
											flexDirection: "column",
											gap: 1,
										}}
									>
										{showFollowUp && (
											<FollowUpDateTimeCard
												dateTime={log.followUpDateTime!}
											/>
										)}
										<CallDetailTag
											label="Remarks"
											value={log.remarks || "N/A"}
										/>
										{detailFields.map(f => (
											<CallDetailTag
												key={f.label}
												label={f.label}
												value={f.value}
											/>
										))}
									</Box>

									{log.callRecordingUrl && (
										<Box
											sx={{
												mx: { xs: 1, sm: 1.5 },
												mb: 1.5,
												p: 1.25,
												borderRadius: 1,
												bgcolor:
													"rgba(25,118,210,0.04)",
												border: "1px solid",
												borderColor:
													"rgba(25,118,210,0.2)",
											}}
										>
											<Stack
												direction="row"
												alignItems="center"
												gap={0.75}
												mb={0.75}
											>
												<HeadphonesOutlinedIcon
													sx={{
														fontSize: 13,
														color: "primary.main",
													}}
												/>
												<Typography
													variant="caption"
													fontWeight={700}
													color="primary.main"
													sx={{
														textTransform:
															"uppercase",
														fontSize: "0.62rem",
														letterSpacing: 0.8,
													}}
												>
													Call Recording
												</Typography>
											</Stack>
											<audio
												controls
												src={log.callRecordingUrl}
												style={{
													width: "100%",
													height: 36,
												}}
												onPlay={e => {
													const cur = e.currentTarget;
													if (
														currentAudioRef.current &&
														currentAudioRef.current !==
															cur
													)
														currentAudioRef.current.pause();
													currentAudioRef.current =
														cur;
												}}
											/>
										</Box>
									)}
								</Collapse>
							</Box>
						</Box>
					);
				})}

				{hasMore && <Box ref={sentinelRef} sx={{ height: 1 }} />}

				{loading && (
					<Box
						sx={{
							display: "flex",
							justifyContent: "center",
							py: 2,
						}}
					>
						<CircularProgress size={24} />
					</Box>
				)}
			</Stack>
		</Box>
	);
};

const LeadPreviewDialog = ({
	open,
	onClose,
	leadId,
	campaignId,
	showHistory = true,
}: Props) => {
	const [activeTab, setActiveTab] = useState(0);

	const [lead, setLead] = useState<LeadDetail | null>(null);
	const [leadLoading, setLeadLoading] = useState(false);

	const [callLogs, setCallLogs] = useState<CallLog[]>([]);
	const [callLogsLoading, setCallLogsLoading] = useState(false);
	const [callLogsFetched, setCallLogsFetched] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const [hasMore, setHasMore] = useState(true);
	const { showNotification } = useNotification();

	const fetchLeadData = useCallback(async () => {
		if (!leadId) return;
		setLeadLoading(true);
		try {
			const res = await apiClient.get(`/api/lead/${leadId}`, {
				params: campaignId ? { campaignId } : {},
			});
			setLead(res.data.data);
		} catch (error) {
			console.error("Failed to load lead details:", error);
			showNotification(getErrorMessage(error), "error");
		} finally {
			setLeadLoading(false);
		}
	}, [leadId, campaignId]);

	const fetchCallLogs = useCallback(
		async (page: number) => {
			if (!leadId) return;
			setCallLogsLoading(true);
			try {
				const res = await apiClient.get(
					`/api/lead/${leadId}/call-logs`,
					{
						params: {
							page,
							limit: CALL_LOGS_PER_PAGE,
							...(campaignId ? { campaignId } : {}),
						},
					}
				);
				const newLogs = res.data.data;
				const pagination = res.data.pagination;
				if (page === 1) {
					setCallLogs(newLogs);
				} else {
					setCallLogs(prev => [...prev, ...newLogs]);
				}
				setCallLogsFetched(true);
				setCurrentPage(page);
				setHasMore(page < pagination.pages);
			} catch (error) {
				console.error("Failed to load call logs:", error);
				showNotification(getErrorMessage(error), "error");
			} finally {
				setCallLogsLoading(false);
			}
		},
		[leadId, campaignId]
	);

	useEffect(() => {
		if (!open || !leadId) {
			setLead(null);
			setCallLogs([]);
			setCallLogsFetched(false);
			setCurrentPage(1);
			setHasMore(true);
			setActiveTab(0);
			return;
		}
		fetchLeadData();
	}, [open, leadId]);

	const handleTabChange = (_: React.SyntheticEvent, val: number) => {
		setActiveTab(val);
		if (val === 1 && !callLogsFetched) fetchCallLogs(1);
	};

	const loadMoreCallLogs = () => {
		if (hasMore && !callLogsLoading) {
			fetchCallLogs(currentPage + 1);
		}
	};

	const fullName = lead
		? [lead.firstName, lead.middleName, lead.lastName]
				.filter(Boolean)
				.join(" ")
		: "";

	const callCount = lead?.callLogsCount ?? 0;

	return (
		<Dialog
			open={open}
			onClose={onClose}
			fullWidth
			maxWidth="sm"
			sx={{
				"& .MuiDialog-paper": {
					maxWidth: 520,
					borderRadius: 1,
					overflow: "hidden",
				},
			}}
		>
			<Box
				sx={{
					px: 3,
					pt: 2.5,
					pb: 0,
					borderBottom: "1px solid",
					borderColor: "divider",
					bgcolor: "background.paper",
				}}
			>
				<Stack
					direction="row"
					alignItems="flex-start"
					justifyContent="space-between"
					mb={2}
					minHeight={52}
				>
					{leadLoading ? (
						<Stack
							direction="row"
							alignItems="center"
							spacing={2}
							sx={{ flex: 1, minWidth: 0 }}
						>
							<Skeleton
								variant="circular"
								width={46}
								height={46}
								sx={{ flexShrink: 0 }}
							/>
							<Box sx={{ minWidth: 0, flex: 1 }}>
								<Skeleton width="50%" height={22} />
								<Skeleton
									width="35%"
									height={20}
									sx={{ mt: 0.5 }}
								/>
							</Box>
						</Stack>
					) : lead ? (
						<Stack
							direction="row"
							alignItems="center"
							spacing={2}
							sx={{ flex: 1, minWidth: 0 }}
						>
							<Avatar
								src={fallbackImage({
									firstName: lead.firstName ?? "",
									lastName:
										lead.lastName ?? lead.firstName ?? "",
								})}
								sx={{ width: 42, height: 42, flexShrink: 0 }}
							/>
							<Box sx={{ minWidth: 0 }}>
								<Tooltip title={fullName} arrow>
									<Typography
										variant="h6"
										fontWeight={700}
										lineHeight={1.2}
										noWrap
										sx={{
											maxWidth: "100%",
											overflow: "hidden",
											textOverflow: "ellipsis",
											whiteSpace: "nowrap",
											cursor: "pointer",
											textTransform: "capitalize",
										}}
									>
										{fullName}
									</Typography>
								</Tooltip>

								<Stack
									direction="row"
									spacing={0.5}
									mt={0.6}
									alignItems="center"
									sx={{ flexWrap: "wrap", rowGap: 0.5 }}
								>
									{lead.leadStatus !== undefined && (
										<Chip
											label={
												callingStatusNumToStr[
													lead.leadStatus
												]
											}
											color={leadStatusColor(
												lead.leadStatus
											)}
											size="small"
											sx={{
												maxWidth: "100%",
												height: 22,
												"& .MuiChip-label": {
													px: 0.8,
													fontSize: 11,
													overflow: "hidden",
													textOverflow: "ellipsis",
												},
											}}
										/>
									)}
									{lead.stage && (
										<Chip
											label={stageLabel(lead.stage)}
											size="small"
											variant="outlined"
											sx={{
												height: 22,
												color: "text.secondary",
												"& .MuiChip-label": {
													px: 0.8,
													fontSize: 11,
												},
											}}
										/>
									)}
								</Stack>
							</Box>
						</Stack>
					) : null}

					<IconButton
						size="small"
						onClick={onClose}
						sx={{ flexShrink: 0, ml: 1, mt: 0.25 }}
					>
						<CloseIcon fontSize="small" />
					</IconButton>
				</Stack>
				<Tabs
					value={activeTab}
					onChange={handleTabChange}
					variant="fullWidth"
					sx={{
						"& .MuiTab-root": {
							textTransform: "none",
							fontWeight: 600,
							fontSize: 14,
							minWidth: 0,
							px: 2,
						},
						"& .MuiTabs-indicator": {
							height: 3,
							borderRadius: "2px 2px 0 0",
						},
					}}
				>
					<Tab label="Lead Info" />
					<Tab
						label={
							<Stack
								direction="row"
								alignItems="center"
								spacing={0.75}
							>
								<span>Call Logs</span>
								{callCount > 0 && (
									<Box
										sx={{
											bgcolor:
												activeTab === 1
													? "primary.main"
													: "action.selected",
											color:
												activeTab === 1
													? "white"
													: "text.secondary",
											borderRadius: "50px",
											px: 0.8,
											fontSize: "0.68rem",
											fontWeight: 700,
											lineHeight: 1.7,
											minWidth: 20,
											textAlign: "center",
											transition: "all 0.2s",
										}}
									>
										{callCount}
									</Box>
								)}
							</Stack>
						}
					/>
				</Tabs>
			</Box>

			<Box sx={{ overflowY: "auto", height: { xs: "72vh", sm: "65vh" } }}>
				{activeTab === 0 &&
					(leadLoading ? (
						<LeadInfoSkeleton />
					) : lead ? (
						<LeadInfoTab
							lead={lead}
							leadId={leadId ?? lead._id}
							showHistory={showHistory}
							campaignId={campaignId}
						/>
					) : (
						<Box sx={{ py: 10, textAlign: "center" }}>
							<Typography color="text.secondary" variant="body2">
								Failed to load lead data.
							</Typography>
						</Box>
					))}
				{activeTab === 1 &&
					(callLogsLoading && callLogs.length === 0 ? (
						<CallLogsSkeleton />
					) : (
						<CallLogsTab
							callLogs={callLogs}
							loading={callLogsLoading}
							hasMore={hasMore}
							onLoadMore={loadMoreCallLogs}
						/>
					))}
			</Box>
		</Dialog>
	);
};

export default LeadPreviewDialog;