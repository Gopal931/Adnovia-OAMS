import {
	Avatar,
	Box,
	Chip,
	CircularProgress,
	Dialog,
	DialogContent,
	Divider,
	IconButton,
	Stack,
	Typography,
	Button,
} from "@mui/material";
import { useState, useEffect } from "react";
import CloseIcon from "@mui/icons-material/Close";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import CampingOutlinedIcon from "@mui/icons-material/CabinOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CommentOutlinedIcon from "@mui/icons-material/CommentOutlined";
import SourceOutlinedIcon from "@mui/icons-material/SourceOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import HistoryIcon from "@mui/icons-material/History";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import type {
	LeadRow,
	CallerHistoryEntry,
	CallerUser,
} from "../../types/index";
import { callingStatusNumToStr } from "../../constants/index";
import apiClient from "../../config/axios";
import { leadStatusColor, stageLabel, formatDate } from "../common/index";
import { fallbackImage } from "../../utils";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";

type Props = {
	open: boolean;
	onClose: () => void;
	lead: LeadRow | null;
	showHistory?: boolean;
};

const boolLabel = (value?: boolean) => {
	if (value === undefined || value === null) return "N/A";
	return value ? "Yes" : "No";
};

const getUserName = (user?: CallerUser | null) => {
	if (!user) return "None";
	return [user.firstName, user.lastName].filter(Boolean).join(" ");
};

const actionChip = (
	action: CallerHistoryEntry["action"]
): { label: string; color: "success" | "warning" | "error" | "default" } => {
	switch (action) {
		case "assigned":
			return { label: "Assigned", color: "success" };
		case "reassigned":
			return { label: "Reassigned", color: "warning" };
		case "removed":
			return { label: "Removed", color: "error" };
		case "stage-moved":
			return { label: "Stage Move", color: "default" };
	}
};

const ContactCard = ({
	icon,
	label,
	value,
	iconBg,
	iconColor,
	hoverBg,
}: {
	icon: React.ReactNode;
	label: string;
	value?: string;
	iconBg: string;
	iconColor: string;
	hoverBg: string;
}) => (
	<Box
		sx={{
			display: "flex",
			alignItems: "center",
			gap: 1.5,
			p: 1.5,
			borderRadius: 2,
			bgcolor: "background.paper",
			flex: 1,
			minWidth: 0,
			transition: "background-color 0.15s ease",
			"&:hover": { bgcolor: hoverBg },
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
			<Typography variant="caption" color="text.secondary">
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={500} noWrap>
				{value || "N/A"}
			</Typography>
		</Box>
	</Box>
);

const InfoRow = ({
	icon,
	label,
	value,
}: {
	icon: React.ReactNode;
	label: string;
	value?: React.ReactNode;
}) => (
	<Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
		<Box sx={{ color: "text.secondary", mt: 0.1, flexShrink: 0 }}>
			{icon}
		</Box>
		<Box>
			<Typography variant="caption" color="text.secondary">
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={500} color="text.primary">
				{value || "N/A"}
			</Typography>
		</Box>
	</Box>
);

const LeadPreviewDialog = ({
	open,
	onClose,
	lead,
	showHistory = true,
}: Props) => {
	const [showAllRemarks, setShowAllRemarks] = useState(false);
	const [showCallerHistory, setShowCallerHistory] = useState(false);
	const [callerHistory, setCallerHistory] = useState<CallerHistoryEntry[]>(
		[]
	);
	const [historyLoading, setHistoryLoading] = useState(false);
	const [callLogs, setCallLogs] = useState<any[]>([]);

	useEffect(() => {
		if (!open) {
			setShowCallerHistory(false);
			setCallerHistory([]);
			setShowAllRemarks(false);
			setCallLogs([]);
			return;
		}
		if (lead?._id) {
			apiClient
				.get(`/api/lead/${lead._id}`)
				.then(res => setCallLogs(res.data.data.callLogs ?? []))
				.catch(() => {});
		}
	}, [open, lead?._id]);

	const handleToggleCallerHistory = async () => {
		if (showCallerHistory) {
			setShowCallerHistory(false);
			return;
		}
		if (callerHistory.length > 0) {
			setShowCallerHistory(true);
			return;
		}
		setHistoryLoading(true);
		try {
			const res = await apiClient.get(`/api/lead/${lead!._id}`);
			setCallerHistory(res.data.data.callerHistory ?? []);
			setShowCallerHistory(true);
		} catch {
			//
		} finally {
			setHistoryLoading(false);
		}
	};

	if (!lead) return null;

	const fullName = [lead.firstName, lead.middleName, lead.lastName]
		.filter(Boolean)
		.join(" ");

	const callerName = lead.assignedCaller?.firstName
		? [lead.assignedCaller.firstName, lead.assignedCaller.lastName]
				.filter(Boolean)
				.join(" ")
		: "N/A";

	const currentStageRemarks = (lead.remarks ?? []).filter(
		r => r.stage === lead.stage
	);
	const latestRemark = currentStageRemarks[currentStageRemarks.length - 1];

	return (
		<Dialog
			open={open}
			onClose={onClose}
			fullWidth
			maxWidth="sm"
			sx={{
				"& .MuiDialog-paper": {
					maxWidth: 500,
				},
			}}
		>
			<Box
				sx={{
					px: 3,
					pt: 3,
					pb: 2,
					display: "flex",
					alignItems: "flex-start",
					justifyContent: "space-between",
					gap: 1,
				}}
			>
				<Stack direction="row" alignItems="center" spacing={2}>
					<Avatar
						src={fallbackImage({
							firstName: lead.firstName ?? "",
							lastName:
								lead.lastName?.[0] ??
								lead.firstName?.[1] ??
								lead.firstName?.[0] ??
								"",
						})}
						sx={{ width: 42, height: 42 }}
					/>
					<Box>
						<Typography
							variant="h6"
							fontWeight={700}
							lineHeight={1.2}
							sx={{
								maxWidth: 260,
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: "nowrap",
							}}
							title={fullName}
						>
							{fullName}
						</Typography>
						<Stack
							direction="row"
							spacing={0.75}
							mt={0.6}
							flexWrap="wrap"
						>
							{lead.leadStatus !== undefined && (
								<Chip
									label={
										callingStatusNumToStr[lead.leadStatus]
									}
									color={leadStatusColor(lead.leadStatus)}
									size="small"
								/>
							)}
							{lead.stage && (
								<Chip
									label={stageLabel(lead.stage)}
									size="small"
									variant="outlined"
									sx={{ color: "text.secondary" }}
								/>
							)}
						</Stack>
					</Box>
				</Stack>
				<IconButton
					size="small"
					onClick={onClose}
					sx={{ flexShrink: 0 }}
				>
					<CloseIcon fontSize="small" />
				</IconButton>
			</Box>

			<Divider />

			<DialogContent sx={{ px: 3, py: 2.5 }}>
				<Stack spacing={2.5}>
					<Stack spacing={1}>
						<ContactCard
							icon={<PhoneAndroidIcon sx={{ fontSize: 18 }} />}
							label="Student Mobile"
							value={lead.studentMobile}
							iconBg="rgba(25, 118, 210, 0.1)"
							iconColor="#1976d2"
							hoverBg="rgba(25, 118, 210, 0.07)"
						/>
						<ContactCard
							icon={<PhoneOutlinedIcon sx={{ fontSize: 18 }} />}
							label="Parent Mobile"
							value={lead.parentMobile}
							iconBg="rgba(25, 118, 210, 0.1)"
							iconColor="#1976d2"
							hoverBg="rgba(25, 118, 210, 0.07)"
						/>
						<ContactCard
							icon={<WhatsAppIcon sx={{ fontSize: 18 }} />}
							label="WhatsApp"
							value={lead.whatsappNumber}
							iconBg="rgba(37, 211, 102, 0.12)"
							iconColor="#25d366"
							hoverBg="rgba(37, 211, 102, 0.08)"
						/>
					</Stack>

					<Divider />

					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 2,
						}}
					>
						<InfoRow
							icon={<PersonOutlineIcon sx={{ fontSize: 16 }} />}
							label="Contact Person"
							value={lead.contactPerson}
						/>
						<InfoRow
							icon={
								<LocationOnOutlinedIcon sx={{ fontSize: 16 }} />
							}
							label="City"
							value={lead.city}
						/>
						<InfoRow
							icon={<SchoolOutlinedIcon sx={{ fontSize: 16 }} />}
							label="Class"
							value={lead.class}
						/>
						<InfoRow
							icon={
								<MenuBookOutlinedIcon sx={{ fontSize: 16 }} />
							}
							label="Stream"
							value={lead.stream}
						/>
						<InfoRow
							icon={<SchoolOutlinedIcon sx={{ fontSize: 16 }} />}
							label="School"
							value={lead.schoolName}
						/>
						<InfoRow
							icon={
								<EmojiEventsOutlinedIcon
									sx={{ fontSize: 16 }}
								/>
							}
							label="Marks"
							value={
								lead.marksObtained !== undefined
									? String(lead.marksObtained)
									: "N/A"
							}
						/>

						{showHistory && (
							<>
								<InfoRow
									icon={
										<SourceOutlinedIcon
											sx={{ fontSize: 16 }}
										/>
									}
									label="Source of Lead"
									value={lead.sourceOfLead}
								/>
								<InfoRow
									icon={
										<ManageAccountsOutlinedIcon
											sx={{ fontSize: 16 }}
										/>
									}
									label="Assigned Caller"
									value={callerName}
								/>
							</>
						)}

						<InfoRow
							icon={<ScienceOutlinedIcon sx={{ fontSize: 16 }} />}
							label="Engineering Interest"
							value={boolLabel(lead.interestedInEngineering)}
						/>
						<InfoRow
							icon={<CampingOutlinedIcon sx={{ fontSize: 16 }} />}
							label="Bootcamp"
							value={boolLabel(lead.bootCampAttended)}
						/>
						<InfoRow
							icon={
								<CalendarTodayOutlinedIcon
									sx={{ fontSize: 16 }}
								/>
							}
							label="Last Call"
							value={formatDate(lead.lastCallDate)}
						/>
						<InfoRow
							icon={<PlaceOutlinedIcon sx={{ fontSize: 16 }} />}
							label="Date of Test"
							value={formatDate(lead.dateOfTest)}
						/>
						{lead.placeOfTest && (
							<InfoRow
								icon={
									<PlaceOutlinedIcon sx={{ fontSize: 16 }} />
								}
								label="Place of Test"
								value={lead.placeOfTest}
							/>
						)}
					</Box>

					{lead.remarks && lead.remarks.length > 0 && (
						<>
							<Divider />
							<Box>
								<Stack
									direction="row"
									alignItems="center"
									justifyContent="space-between"
									mb={1}
								>
									<Stack
										direction="row"
										alignItems="center"
										gap={0.5}
									>
										<CommentOutlinedIcon
											fontSize="small"
											color="primary"
										/>
										<Typography
											variant="body2"
											fontWeight={600}
											color="text.secondary"
										>
											Remarks
										</Typography>
									</Stack>
									{showHistory && (
										<Button
											size="small"
											variant="text"
											onClick={() =>
												setShowAllRemarks(prev => !prev)
											}
											sx={{
												fontSize: 12,
												p: 0,
												minWidth: 0,
											}}
										>
											{showAllRemarks
												? "Close"
												: "Remarks History"}
										</Button>
									)}
								</Stack>

								{latestRemark ? (
									<Typography
										variant="body2"
										color="text.primary"
										sx={{
											mb: showAllRemarks ? 2 : 0,
											wordBreak: "break-word",
										}}
										title={latestRemark.message}
									>
										{latestRemark.message}
									</Typography>
								) : (
									<Typography
										variant="body2"
										color="text.disabled"
										fontStyle="italic"
										sx={{ mb: showAllRemarks ? 2 : 0 }}
									>
										No remark for this stage yet
									</Typography>
								)}

								{showHistory && showAllRemarks && (
									<Stack spacing={1.5}>
										<Divider />
										{[...lead.remarks]
											.reverse()
											.map((remark, index) => (
												<Box key={remark._id ?? index}>
													<Typography
														variant="body2"
														color="text.primary"
														sx={{
															mb: showAllRemarks
																? 2
																: 0,
															wordBreak:
																"break-word",
														}}
													>
														{remark.message}
													</Typography>
													<Stack
														direction="row"
														spacing={1}
														mt={0.25}
														alignItems="center"
													>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															By{" "}
															{remark.updatedBy
																? `${remark.updatedBy.firstName ?? ""} ${remark.updatedBy.lastName ?? ""}`.trim()
																: "Unknown"}
														</Typography>
														<Typography
															variant="caption"
															color="divider"
														>
															•
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															{formatDate(
																remark.timestamp
															)}
														</Typography>
														<Typography
															variant="caption"
															color="divider"
														>
															•
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															{remark.stage
																? `Stage ${remark.stage}`
																: ""}
														</Typography>
													</Stack>
												</Box>
											))}
									</Stack>
								)}
							</Box>
						</>
					)}
					{callLogs.filter(log => log.callRecordingUrl).length >
						0 && (
						<>
							<Divider />
							<Box>
								<Stack
									direction="row"
									alignItems="center"
									gap={0.5}
									mb={1.5}
								>
									<HeadphonesOutlinedIcon
										fontSize="small"
										color="primary"
									/>
									<Typography
										variant="body2"
										fontWeight={600}
										color="text.secondary"
									>
										Call Recordings
									</Typography>
								</Stack>
								<Stack spacing={1.5}>
									{callLogs
										.filter(log => log.callRecordingUrl)
										.map((log, i) => (
											<Box
												key={log._id ?? i}
												sx={{
													p: 1.5,
													border: "1px solid",
													borderColor: "divider",
													borderRadius: 2,
													bgcolor:
														"background.default",
												}}
											>
												<Stack
													direction="row"
													justifyContent="space-between"
													mb={0.75}
												>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{
															log.callerId
																?.firstName
														}{" "}
														{log.callerId?.lastName}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{formatDate(
															log.callDate
														)}
													</Typography>
												</Stack>
												<audio
													controls
													src={log.callRecordingUrl}
													style={{
														width: "100%",
														height: 36,
													}}
												/>
											</Box>
										))}
								</Stack>
							</Box>
						</>
					)}

					{showHistory && (
						<>
							<Divider />
							<Box>
								<Stack
									direction="row"
									alignItems="center"
									justifyContent="space-between"
									mb={1}
								>
									<Stack
										direction="row"
										alignItems="center"
										gap={0.5}
									>
										<HistoryIcon
											fontSize="small"
											color="primary"
										/>
										<Typography
											variant="body2"
											fontWeight={600}
											color="text.secondary"
										>
											Caller History
										</Typography>
									</Stack>
									<Button
										size="small"
										variant="text"
										disabled={historyLoading}
										onClick={handleToggleCallerHistory}
										sx={{ fontSize: 12, p: 0, minWidth: 0 }}
									>
										{historyLoading ? (
											<CircularProgress size={12} />
										) : showCallerHistory ? (
											"Close"
										) : (
											"View History"
										)}
									</Button>
								</Stack>

								{showCallerHistory && (
									<Stack spacing={1}>
										{callerHistory.length === 0 ? (
											<Typography
												variant="body2"
												color="text.disabled"
												fontStyle="italic"
											>
												No caller history yet
											</Typography>
										) : (
											[...callerHistory]
												.reverse()
												.map((entry, index) => {
													const { label, color } =
														actionChip(
															entry.action
														);
													return (
														<Box
															key={
																entry._id ??
																index
															}
															sx={{
																px: 1.5,
																py: 1.25,
																borderRadius: 2,
																border: "1px solid",
																borderColor:
																	"divider",
																bgcolor:
																	"background.default",
															}}
														>
															<Stack
																direction="row"
																alignItems="center"
																justifyContent="space-between"
																mb={0.75}
															>
																<Chip
																	label={
																		label
																	}
																	color={
																		color
																	}
																	size="small"
																	sx={{
																		fontSize: 11,
																		height: 20,
																	}}
																/>
																<Typography
																	variant="caption"
																	color="text.secondary"
																>
																	Stage{" "}
																	{entry.stage ??
																		"-"}
																</Typography>
															</Stack>

															<Stack
																direction="row"
																alignItems="center"
																spacing={0.75}
																mb={0.4}
															>
																<Typography
																	variant="body2"
																	fontWeight={
																		500
																	}
																	color={
																		entry.callerFrom
																			? "text.primary"
																			: "text.disabled"
																	}
																>
																	{getUserName(
																		entry.callerFrom
																	)}
																</Typography>
																<ArrowForwardIcon
																	sx={{
																		fontSize: 14,
																		color: "text.secondary",
																		flexShrink: 0,
																	}}
																/>
																<Typography
																	variant="body2"
																	fontWeight={
																		500
																	}
																	color={
																		entry.callerTo
																			? "text.primary"
																			: "text.disabled"
																	}
																>
																	{getUserName(
																		entry.callerTo
																	)}
																</Typography>
															</Stack>

															<Stack
																direction="row"
																spacing={1}
																alignItems="center"
															>
																<Typography
																	variant="caption"
																	color="text.secondary"
																>
																	By{" "}
																	{getUserName(
																		entry.assignedBy
																	)}
																</Typography>
																<Typography
																	variant="caption"
																	color="divider"
																>
																	•
																</Typography>
																<Typography
																	variant="caption"
																	color="text.secondary"
																>
																	{formatDate(
																		entry.timestamp
																	)}
																</Typography>
															</Stack>
														</Box>
													);
												})
										)}
									</Stack>
								)}
							</Box>
						</>
					)}
				</Stack>
			</DialogContent>
		</Dialog>
	);
};

export default LeadPreviewDialog;
