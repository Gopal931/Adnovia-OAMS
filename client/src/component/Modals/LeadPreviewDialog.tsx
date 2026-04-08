import {
	Avatar,
	Box,
	Chip,
	Dialog,
	DialogContent,
	Divider,
	IconButton,
	Stack,
	Typography,
	Button,
} from "@mui/material";
import { useState } from "react";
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
import type { LeadRow } from "../../types/index";
import { callingStatusNumToStr } from "../../constants/index";

type Props = {
	open: boolean;
	onClose: () => void;
	lead: LeadRow | null;
	showHistory?: boolean;
};

const leadStatusColor = (
	status: number
): "default" | "info" | "success" | "warning" | "error" | "primary" => {
	switch (status) {
		case 5:
			return "success";
		case 10:
			return "error";
		case 15:
			return "warning";
		case 20:
			return "warning";
		case 25:
			return "warning";
		case 30:
			return "default";
		case 35:
			return "default";
		case 40:
			return "error";
		case 45:
			return "info";
		case 50:
			return "info";
		case 55:
			return "success";
		case 60:
			return "error";
		default:
			return "default";
	}
};

const stageLabel = (stage?: number) => {
	switch (stage) {
		case 1:
			return "Stage 1";
		case 2:
			return "Stage 2";
		case 3:
			return "Stage 3";
		default:
			return "-";
	}
};

const formatDate = (value?: string) => {
	if (!value) return "N/A";
	const date = new Date(value);
	if (isNaN(date.getTime())) return "N/A";
	return new Intl.DateTimeFormat("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
};

const boolLabel = (value?: boolean) => {
	if (value === undefined || value === null) return "N/A";
	return value ? "Yes" : "No";
};

const getInitials = (name: string) => {
	const parts = name.trim().split(" ").filter(Boolean);
	if (parts.length === 0) return "?";
	if (parts.length === 1) return parts[0][0].toUpperCase();
	return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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
	if (!lead) return null;

	const fullName = [lead.firstName, lead.middleName, lead.lastName]
		.filter(Boolean)
		.join(" ");

	const callerName = lead.assignedCaller?.firstName
		? [lead.assignedCaller.firstName, lead.assignedCaller.lastName]
				.filter(Boolean)
				.join(" ")
		: "—";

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
						sx={{
							width: 52,
							height: 52,
							bgcolor: "primary.main",
							fontSize: 18,
							fontWeight: 700,
						}}
					>
						{getInitials(fullName)}
					</Avatar>
					<Box>
						<Typography
							variant="h6"
							fontWeight={700}
							lineHeight={1.2}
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
							{showHistory && lead.stage && (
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
										sx={{ mb: showAllRemarks ? 2 : 0 }}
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
				</Stack>
			</DialogContent>
		</Dialog>
	);
};

export default LeadPreviewDialog;
