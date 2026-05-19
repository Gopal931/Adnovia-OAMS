import { useEffect, useState } from "react";
import {
	Dialog,
	DialogActions,
	DialogContent,
	TextField,
	Stack,
	Button,
	MenuItem,
	Autocomplete,
	Typography,
	Box,
	Avatar,
	Divider,
	Chip,
	CircularProgress,
	DialogTitle,
	Tooltip,
} from "@mui/material";
import { isAxiosError } from "axios";
import CloseIcon from "@mui/icons-material/Close";
import IconButton from "@mui/material/IconButton";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PhoneCallbackIcon from "@mui/icons-material/PhoneCallback";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";
import type {
	CampaignAssignedCaller,
	CallForm,
	LeadInfoForm,
} from "../../types/index";
import { useAuth } from "../../contexts/AuthContext";
import { getAccess } from "../../layout/accessRules";
import {
	callingStatusNumToStr,
	STATUS_CONNECTED,
	STATUS_INTERESTED,
	STATUS_FOLLOWUP_SCHEDULED,
} from "../../constants/index";
import { leadStatusColor } from "../common/index";

type EditLeadDialogMode = "edit" | "call-log";

const defaultCallForm: CallForm = {
	leadStatus: "5",
	remarks: "",
	callPickedBy: "",
	feeDiscussion: "",
	scopeOfDegree: "",
	programDetails: "",
	campusLocation: "",
	uspsExplained: "",
	nextAction: "",
	followUpDate: "",
	followUpTime: "",
};

const defaultLeadInfoForm: LeadInfoForm = {
	firstName: "",
	middleName: "",
	lastName: "",
	studentMobile: "",
	parentMobile: "",
	whatsappNumber: "",
	city: "",
	class: "",
	stream: "",
	schoolName: "",
	sourceOfLead: "",
	contactPerson: "",
	marksObtained: "",
	dateOfTest: "",
	placeOfTest: "",
	interestedInEngineering: "",
	bootCampAttended: "",
};

const SectionLabel = ({
	icon,
	title,
}: {
	icon: React.ReactNode;
	title: string;
}) => (
	<Stack direction="row" alignItems="center" spacing={0.75} mb={2}>
		<Box sx={{ color: "text.secondary", display: "flex" }}>{icon}</Box>
		<Typography
			variant="caption"
			fontWeight={700}
			color="text.secondary"
			sx={{ letterSpacing: 0.8, textTransform: "uppercase" }}
		>
			{title}
		</Typography>
	</Stack>
);

type Props = {
	open: boolean;
	mode: EditLeadDialogMode;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	leadId?: string;
	campaignId?: string;
	availableCallers: CampaignAssignedCaller[];
};

const EditLeadDialog = ({
	open,
	mode,
	onClose,
	onSuccess,
	leadId,
	campaignId,
	availableCallers,
}: Props) => {
	const { showNotification } = useNotification();
	const { user } = useAuth();
	const access = getAccess(user!);

	const [callForm, setCallForm] = useState<CallForm>(defaultCallForm);
	const [callErrors, setCallErrors] = useState<Record<string, string>>({});
	const [callLoading, setCallLoading] = useState(false);
	const [recordingFile, setRecordingFile] = useState<File | null>(null);

	const [leadForm, setLeadForm] = useState<LeadInfoForm>(defaultLeadInfoForm);
	const [leadErrors, setLeadErrors] = useState<Record<string, string>>({});
	const [leadLoading, setLeadLoading] = useState(false);
	const [selectedCaller, setSelectedCaller] =
		useState<CampaignAssignedCaller | null>(null);
	const [confirmCallLogOpen, setConfirmCallLogOpen] = useState(false);
	const [confirmEditLeadOpen, setConfirmEditLeadOpen] = useState(false);
	const [fetchingLead, setFetchingLead] = useState(false);

	useEffect(() => {
		if (!open || !leadId) return;

		const fetchLead = async () => {
			try {
				setFetchingLead(true);
				const res = await apiClient.get(`/api/lead/${leadId}`, {
					params: { campaignId },
				});

				const data = res.data.data;
				if (mode === "call-log") {
					setCallForm({
						...defaultCallForm,
						leadStatus:
							data.leadStatus !== undefined
								? String(data.leadStatus)
								: "5",
					});
					setRecordingFile(null);
				}

				setLeadForm({
					firstName: data.firstName ?? "",
					middleName: data.middleName ?? "",
					lastName: data.lastName ?? "",
					studentMobile: data.studentMobile ?? "",
					parentMobile: data.parentMobile ?? "",
					whatsappNumber: data.whatsappNumber ?? "",
					city: data.city ?? "",
					class: data.class ?? "",
					stream: data.stream ?? "",
					schoolName: data.schoolName ?? "",
					sourceOfLead: data.sourceOfLead ?? "",
					contactPerson: data.contactPerson ?? "",
					marksObtained:
						data.marksObtained !== undefined
							? String(data.marksObtained)
							: "",
					dateOfTest: data.dateOfTest
						? data.dateOfTest.slice(0, 10)
						: "",
					placeOfTest: data.placeOfTest ?? "",
					interestedInEngineering:
						data.interestedInEngineering !== undefined
							? String(data.interestedInEngineering)
							: "",
					bootCampAttended:
						data.bootCampAttended !== undefined
							? String(data.bootCampAttended)
							: "",
				});

				setSelectedCaller(
					availableCallers.find(
						c => c._id === data.assignedCaller?._id?.toString()
					) ?? null
				);
			} catch (err) {
				console.error("Error fetching lead:", err);
			} finally {
				setFetchingLead(false);
			}
		};

		fetchLead();
	}, [open, leadId, campaignId, availableCallers]);

	const validateCallForm = () => {
		const errs: Record<string, string> = {};
		const status = callForm.leadStatus;

		if (!callForm.remarks?.trim()) errs.remarks = "Remark is required";

		if (STATUS_CONNECTED.includes(status)) {
			if (!callForm.callPickedBy?.trim())
				errs.callPickedBy = "CallPickedBy is Required";
			if (!callForm.nextAction?.trim())
				errs.nextAction = "Next action is required";
		}

		if (STATUS_INTERESTED.includes(status)) {
			if (!callForm.feeDiscussion?.trim())
				errs.feeDiscussion = "Fee details is required";
			if (!callForm.programDetails?.trim())
				errs.programDetails = "Program details is required";
			if (!callForm.uspsExplained?.trim())
				errs.uspsExplained = "USPs discussed is required";
		}

		if (status === STATUS_FOLLOWUP_SCHEDULED) {
			if (!callForm.followUpDate?.trim())
				errs.followUpDate = "Follow-up date is required";
			if (!callForm.followUpTime?.trim())
				errs.followUpTime = "Follow-up time is required";
		}

		setCallErrors(errs);
		return errs;
	};

	const handleSaveCallLog = async () => {
		if (!leadId) return;

		setCallLoading(true);
		try {
			let callRecordingUrl: string | undefined;

			if (recordingFile) {
				const { data } = await apiClient.get(
					"/api/lead/recording-upload-url",
					{
						params: {
							leadId: String(leadId),
							filename: recordingFile.name,
						},
					}
				);
				const formData = new FormData();
				Object.keys(data.presignedUrl.fields).forEach(key =>
					formData.set(key, data.presignedUrl.fields[key])
				);
				formData.append("file", recordingFile);
				await fetch(data.presignedUrl.url, {
					method: "POST",
					body: formData,
				});
				callRecordingUrl = data.fileUrl;
			}

			await apiClient.post(`/api/lead/add-call/${leadId}`, {
				campaignId: campaignId,
				leadStatus: callForm.leadStatus,
				remarks: callForm.remarks,
				callPickedBy: callForm.callPickedBy || undefined,
				feeDiscussion: callForm.feeDiscussion || undefined,
				scopeOfDegree: callForm.scopeOfDegree || undefined,
				programDetails: callForm.programDetails || undefined,
				campusLocation: callForm.campusLocation || undefined,
				uspsExplained: callForm.uspsExplained || undefined,
				nextAction: callForm.nextAction || undefined,
				...(callRecordingUrl ? { callRecordingUrl } : {}),
				...(callForm.leadStatus === STATUS_FOLLOWUP_SCHEDULED
					? {
							followUpDate: callForm.followUpDate,
							followUpTime: callForm.followUpTime,
						}
					: {}),
			});

			showNotification("Call log saved successfully", "success");
			await onSuccess?.();
			onClose();
		} catch (error) {
			showNotification(
				isAxiosError(error)
					? error.response?.data?.message || "Failed to save call log"
					: "Something went wrong",
				"error"
			);
		} finally {
			setCallLoading(false);
		}
	};

	const validateLeadForm = () => {
		const errs: Record<string, string> = {};
		if (!leadForm.firstName.trim()) {
			errs.firstName = "First name is required";
		}
		if (leadForm.firstName.length > 50) {
			errs.firstName = "Max 50 characters allowed";
		}
		if (leadForm.middleName && leadForm.middleName.length > 50) {
			errs.middleName = "Max 50 characters allowed";
		}
		if (leadForm.lastName && leadForm.lastName.length > 50) {
			errs.lastName = "Max 50 characters allowed";
		}
		if (!leadForm.city.trim()) {
			errs.city = "City is required";
		}
		if (!leadForm.class) {
			errs.class = "Class is required";
		}
		if (!leadForm.stream) {
			errs.stream = "Stream is required";
		}
		if (!leadForm.schoolName.trim()) {
			errs.schoolName = "School name is required";
		}
		if (!leadForm.contactPerson.trim()) {
			errs.contactPerson = "Contact person is required";
		}
		if (
			!leadForm.studentMobile.trim() &&
			!leadForm.parentMobile.trim() &&
			!leadForm.whatsappNumber.trim()
		) {
			errs.studentMobile = "At least one mobile number is required";
		}
		setLeadErrors(errs);
		return errs;
	};

	const handleSaveLeadInfo = async () => {
		if (!leadId) return;

		setLeadLoading(true);
		try {
			await apiClient.put(`/api/lead/update-lead/${leadId}`, {
				...leadForm,
				campaignId: campaignId,
				marksObtained: leadForm.marksObtained
					? Number(leadForm.marksObtained)
					: null,
				interestedInEngineering:
					leadForm.interestedInEngineering === "true"
						? true
						: leadForm.interestedInEngineering === "false"
							? false
							: undefined,
				bootCampAttended:
					leadForm.bootCampAttended === "true"
						? true
						: leadForm.bootCampAttended === "false"
							? false
							: undefined,
				callerId: selectedCaller?._id ?? null,
			});

			showNotification("Lead updated successfully", "success");
			await onSuccess?.();
			onClose();
		} catch (error) {
			showNotification(
				isAxiosError(error)
					? error.response?.data?.message || "Failed to update lead"
					: "Something went wrong",
				"error"
			);
		} finally {
			setLeadLoading(false);
		}
	};

	const handleCallChange = (field: string, value: string) => {
		setCallForm(p => ({ ...p, [field]: value }));
		setCallErrors(p => ({ ...p, [field]: "" }));
	};

	const handleLeadChange = (field: string, value: string) => {
		setLeadForm(p => ({ ...p, [field]: value }));
		setLeadErrors(p => ({ ...p, [field]: "" }));
	};

	const isCallLog = mode === "call-log";
	const isLoading = callLoading || leadLoading;
	const leadFullName = [leadForm?.firstName, leadForm?.lastName]
		.filter(Boolean)
		.join(" ");
	const isConnected = STATUS_CONNECTED.includes(callForm.leadStatus);
	const isInterested = STATUS_INTERESTED.includes(callForm.leadStatus);
	const isFollowUpScheduled =
		callForm.leadStatus === STATUS_FOLLOWUP_SCHEDULED;

	const handleCallLogButtonClick = () => {
		if (Object.keys(validateCallForm()).length > 0) return;
		setConfirmCallLogOpen(true);
	};

	const handleEditLeadButtonClick = () => {
		if (Object.keys(validateLeadForm()).length > 0) return;
		setConfirmEditLeadOpen(true);
	};

	return (
		<>
			<Dialog
				open={open}
				onClose={isLoading ? undefined : onClose}
				fullWidth
				maxWidth="sm"
				slotProps={{ paper: { sx: { overflow: "hidden" } } }}
			>
				<Box
					sx={{
						px: 3,
						pt: 2.5,
						pb: 2,
						borderBottom: "1px solid",
						borderColor: "divider",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Stack direction="row" alignItems="center" spacing={1.5}>
						<Avatar
							sx={{
								width: 42,
								height: 42,
								bgcolor: isCallLog
									? "success.main"
									: "primary.main",
							}}
						>
							{isCallLog ? (
								<PhoneCallbackIcon fontSize="small" />
							) : (
								<EditOutlinedIcon fontSize="small" />
							)}
						</Avatar>
						<Box>
							<Typography
								variant="h6"
								fontWeight={700}
								lineHeight={1.2}
							>
								{isCallLog ? "Add Call Log" : "Edit Lead"}
							</Typography>
							{leadFullName && (
								<Typography
									variant="body2"
									color="text.secondary"
								>
									{leadFullName}
								</Typography>
							)}
						</Box>
					</Stack>
					<IconButton
						size="small"
						onClick={onClose}
						disabled={isLoading}
					>
						<CloseIcon fontSize="small" />
					</IconButton>
				</Box>

				<DialogContent sx={{ px: 3, py: 3 }}>
					{fetchingLead ? (
						<Box
							sx={{
								minHeight: 400,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<CircularProgress />
						</Box>
					) : (
						<>
							{isCallLog && (
								<Stack spacing={2.5}>
									<Box>
										<Typography
											variant="body2"
											fontWeight={600}
											mb={0.75}
										>
											Calling Status
										</Typography>
										<TextField
											select
											fullWidth
											size="small"
											value={callForm.leadStatus}
											onChange={e =>
												handleCallChange(
													"leadStatus",
													e.target.value
												)
											}
											slotProps={{
												select: {
													renderValue: value => (
														<Chip
															label={
																callingStatusNumToStr[
																	Number(
																		value
																	)
																] ?? value
															}
															size="small"
															color={leadStatusColor(
																Number(value)
															)}
															sx={{
																fontWeight: 600,
																height: 24,
															}}
														/>
													),
													MenuProps: {
														PaperProps: {
															sx: {
																maxHeight: 260,
																overflowY:
																	"auto",
															},
														},
													},
												},
											}}
										>
											{Object.entries(
												callingStatusNumToStr
											).map(([num, label]) => (
												<MenuItem key={num} value={num}>
													<Chip
														label={label}
														size="small"
														color={leadStatusColor(
															Number(num)
														)}
														sx={{
															fontWeight: 500,
															height: 22,
															pointerEvents:
																"none",
														}}
													/>
												</MenuItem>
											))}
										</TextField>
									</Box>

									{isConnected && (
										<TextField
											label="Call Picked By"
											required
											fullWidth
											size="small"
											value={callForm.callPickedBy}
											error={!!callErrors.callPickedBy}
											helperText={callErrors.callPickedBy}
											onChange={e =>
												handleCallChange(
													"callPickedBy",
													e.target.value
												)
											}
										/>
									)}
									{isInterested && (
										<Stack
											direction={{
												xs: "column",
												sm: "row",
											}}
											spacing={2}
										>
											<TextField
												label="Scope of the Degree"
												fullWidth
												size="small"
												value={callForm.scopeOfDegree}
												onChange={e =>
													handleCallChange(
														"scopeOfDegree",
														e.target.value
													)
												}
											/>
										</Stack>
									)}
									{isInterested && (
										<TextField
											label="Program Details"
											required
											fullWidth
											size="small"
											value={callForm.programDetails}
											error={!!callErrors.programDetails}
											helperText={
												callErrors.programDetails
											}
											onChange={e =>
												handleCallChange(
													"programDetails",
													e.target.value
												)
											}
										/>
									)}
									{isInterested && (
										<TextField
											label="Campus Location"
											fullWidth
											size="small"
											value={callForm.campusLocation}
											onChange={e =>
												handleCallChange(
													"campusLocation",
													e.target.value
												)
											}
										/>
									)}

									{isConnected && (
										<TextField
											label="Next Action"
											required
											fullWidth
											size="small"
											value={callForm.nextAction}
											error={!!callErrors.nextAction}
											helperText={callErrors.nextAction}
											onChange={e =>
												handleCallChange(
													"nextAction",
													e.target.value
												)
											}
										/>
									)}
									{isInterested && (
										<TextField
											label="USPs discussed"
											required
											fullWidth
											multiline
											rows={2}
											size="small"
											value={callForm.uspsExplained}
											error={!!callErrors.uspsExplained}
											helperText={
												callErrors.uspsExplained
											}
											onChange={e =>
												handleCallChange(
													"uspsExplained",
													e.target.value
												)
											}
										/>
									)}
									{isInterested && (
										<TextField
											label="Fee Discussion"
											required
											multiline
											rows={2}
											fullWidth
											size="small"
											value={callForm.feeDiscussion}
											error={!!callErrors.feeDiscussion}
											helperText={
												callErrors.feeDiscussion
											}
											onChange={e =>
												handleCallChange(
													"feeDiscussion",
													e.target.value
												)
											}
										/>
									)}

									{isFollowUpScheduled && (
										<Box>
											<Stack
												direction="row"
												alignItems="center"
												spacing={0.75}
												mb={0.75}
											>
												<EventOutlinedIcon
													sx={{
														fontSize: 16,
														color: "text.secondary",
													}}
												/>
												<Typography
													variant="body2"
													fontWeight={600}
												>
													Schedule Follow-up{" "}
													<Typography
														component="span"
														color="error"
													>
														*
													</Typography>
												</Typography>
											</Stack>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													label="Follow-up Date"
													fullWidth
													size="small"
													type="date"
													value={
														callForm.followUpDate
													}
													error={
														!!callErrors.followUpDate
													}
													helperText={
														callErrors.followUpDate
													}
													onChange={e =>
														handleCallChange(
															"followUpDate",
															e.target.value
														)
													}
													slotProps={{
														inputLabel: {
															shrink: true,
														},
													}}
												/>
												<TextField
													label="Follow-up Time"
													fullWidth
													size="small"
													type="time"
													value={
														callForm.followUpTime
													}
													error={
														!!callErrors.followUpTime
													}
													helperText={
														callErrors.followUpTime
													}
													onChange={e =>
														handleCallChange(
															"followUpTime",
															e.target.value
														)
													}
													slotProps={{
														inputLabel: {
															shrink: true,
														},
													}}
												/>
											</Stack>
										</Box>
									)}

									<Box>
										<Typography
											variant="body2"
											fontWeight={600}
											mb={0.75}
										>
											Remark{" "}
											<Typography
												component="span"
												color="error"
											>
												*
											</Typography>
										</Typography>
										<TextField
											fullWidth
											size="small"
											multiline
											rows={4}
											placeholder="What happened on the call? Add notes here..."
											value={callForm.remarks}
											error={!!callErrors.remarks}
											helperText={
												callErrors.remarks ||
												`${callForm.remarks.length}/1000`
											}
											onChange={e => {
												if (
													e.target.value.length <=
													1000
												)
													handleCallChange(
														"remarks",
														e.target.value
													);
											}}
										/>
									</Box>

									<Box>
										<Stack
											direction="row"
											alignItems="center"
											spacing={0.75}
											mb={0.75}
										>
											<HeadphonesOutlinedIcon
												sx={{
													fontSize: 16,
													color: "text.secondary",
												}}
											/>
											<Typography
												variant="body2"
												fontWeight={600}
											>
												Call Recording
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
											>
												(optional)
											</Typography>
										</Stack>
										<Box
											component="label"
											sx={{
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
												gap: 0.5,
												border: "1.5px dashed",
												borderColor: recordingFile
													? "success.main"
													: "divider",
												borderRadius: 1.5,
												p: 2.5,
												cursor: "pointer",
												bgcolor: "background.paper",
												transition:
													"border-color 0.15s ease",
												"&:hover": {
													borderColor: "primary.main",
												},
											}}
										>
											<input
												type="file"
												accept=".mp3,.wav,.m4a,.aac,.ogg,.webm,.opus,.3gp,.amr,.flac,.wma"
												hidden
												onChange={e => {
													const file =
														e.target.files?.[0];
													if (file)
														setRecordingFile(file);
													e.target.value = "";
												}}
											/>
											{recordingFile ? (
												<>
													<CheckCircleOutlineIcon
														sx={{
															fontSize: 22,
															color: "success.main",
														}}
													/>
													<Typography
														variant="body2"
														fontWeight={600}
														color="success.main"
														noWrap
													>
														{recordingFile.name}
													</Typography>
													<audio
														controls
														src={URL.createObjectURL(
															recordingFile
														)}
														style={{
															width: "100%",
															height: 36,
															marginTop: 8,
														}}
													/>
												</>
											) : (
												<>
													<FileUploadOutlinedIcon
														sx={{
															fontSize: 22,
															color: "text.secondary",
														}}
													/>
													<Typography
														variant="body2"
														fontWeight={600}
														color="text.primary"
													>
														Upload call recording
													</Typography>
												</>
											)}
										</Box>
										{recordingFile && (
											<Button
												size="small"
												color="error"
												variant="text"
												sx={{
													mt: 0.5,
													p: 0,
													minWidth: 0,
													fontSize: 12,
												}}
												onClick={() =>
													setRecordingFile(null)
												}
											>
												Remove
											</Button>
										)}
									</Box>
								</Stack>
							)}

							{!isCallLog && (
								<Stack spacing={3}>
									<Box>
										<SectionLabel
											icon={
												<PersonOutlineIcon
													sx={{ fontSize: 15 }}
												/>
											}
											title="Name Info"
										/>
										<Stack
											direction={{
												xs: "column",
												sm: "row",
											}}
											spacing={2}
										>
											<TextField
												label="First Name"
												fullWidth
												required
												size="small"
												value={leadForm.firstName}
												error={!!leadErrors.firstName}
												helperText={
													leadErrors.firstName ||
													`${leadForm.firstName.length}/50`
												}
												slotProps={{
													htmlInput: {
														maxLength: 50,
													},
												}}
												onChange={e =>
													handleLeadChange(
														"firstName",
														e.target.value
													)
												}
											/>
											<TextField
												label="Middle Name"
												fullWidth
												size="small"
												value={leadForm.middleName}
												helperText={`${leadForm.middleName.length}/50`}
												slotProps={{
													htmlInput: {
														maxLength: 50,
													},
												}}
												onChange={e =>
													handleLeadChange(
														"middleName",
														e.target.value
													)
												}
											/>
											<TextField
												label="Last Name"
												fullWidth
												size="small"
												value={leadForm.lastName}
												helperText={`${leadForm.lastName.length}/50`}
												slotProps={{
													htmlInput: {
														maxLength: 50,
													},
												}}
												onChange={e =>
													handleLeadChange(
														"lastName",
														e.target.value
													)
												}
											/>
										</Stack>
									</Box>

									<Divider />

									<Box>
										<SectionLabel
											icon={
												<PhoneOutlinedIcon
													sx={{ fontSize: 15 }}
												/>
											}
											title="Contact Numbers"
										/>
										<Stack
											direction={{
												xs: "column",
												sm: "row",
											}}
											spacing={2}
										>
											<TextField
												label="Student Mobile"
												fullWidth
												size="small"
												value={leadForm.studentMobile}
												error={
													!!leadErrors.studentMobile
												}
												helperText={
													leadErrors.studentMobile
												}
												slotProps={{
													htmlInput: {
														inputMode: "numeric",
														pattern: "[0-9]*",
													},
												}}
												onChange={e =>
													handleLeadChange(
														"studentMobile",
														e.target.value.replace(
															/\D/g,
															""
														)
													)
												}
											/>
											<TextField
												label="Parent Mobile"
												fullWidth
												size="small"
												value={leadForm.parentMobile}
												slotProps={{
													htmlInput: {
														inputMode: "numeric",
														pattern: "[0-9]*",
													},
												}}
												onChange={e =>
													handleLeadChange(
														"parentMobile",
														e.target.value.replace(
															/\D/g,
															""
														)
													)
												}
											/>
											<TextField
												label="WhatsApp"
												fullWidth
												size="small"
												value={leadForm.whatsappNumber}
												slotProps={{
													htmlInput: {
														inputMode: "numeric",
														pattern: "[0-9]*",
													},
												}}
												onChange={e =>
													handleLeadChange(
														"whatsappNumber",
														e.target.value.replace(
															/\D/g,
															""
														)
													)
												}
											/>
										</Stack>
									</Box>

									<Divider />

									<Box>
										<SectionLabel
											icon={
												<SchoolOutlinedIcon
													sx={{ fontSize: 15 }}
												/>
											}
											title="Academic & Other"
										/>
										<Stack spacing={2}>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													label="City"
													fullWidth
													size="small"
													value={leadForm.city}
													error={!!leadErrors.city}
													helperText={leadErrors.city}
													onChange={e =>
														handleLeadChange(
															"city",
															e.target.value
														)
													}
												/>
												<TextField
													label="Contact Person"
													fullWidth
													size="small"
													value={
														leadForm.contactPerson
													}
													error={
														!!leadErrors.contactPerson
													}
													helperText={
														leadErrors.contactPerson
													}
													onChange={e =>
														handleLeadChange(
															"contactPerson",
															e.target.value
														)
													}
												/>
											</Stack>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													select
													label="Class"
													fullWidth
													size="small"
													value={leadForm.class}
													error={!!leadErrors.class}
													helperText={
														leadErrors.class
													}
													onChange={e =>
														handleLeadChange(
															"class",
															e.target.value
														)
													}
												>
													{["11", "12"].map(c => (
														<MenuItem
															key={c}
															value={c}
														>
															Class {c}
														</MenuItem>
													))}
												</TextField>
												<TextField
													select
													label="Stream"
													fullWidth
													size="small"
													value={leadForm.stream}
													error={!!leadErrors.stream}
													helperText={
														leadErrors.stream
													}
													onChange={e =>
														handleLeadChange(
															"stream",
															e.target.value
														)
													}
												>
													{[
														"Science",
														"Commerce",
														"Arts",
													].map(s => (
														<MenuItem
															key={s}
															value={s}
														>
															{s}
														</MenuItem>
													))}
												</TextField>
											</Stack>
											<TextField
												label="School Name"
												fullWidth
												size="small"
												value={leadForm.schoolName}
												error={!!leadErrors.schoolName}
												helperText={
													leadErrors.schoolName
												}
												onChange={e =>
													handleLeadChange(
														"schoolName",
														e.target.value
													)
												}
											/>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													label="Marks Obtained"
													fullWidth
													size="small"
													type="text"
													value={
														leadForm.marksObtained
													}
													inputMode="numeric"
													slotProps={{
														htmlInput: {
															pattern: "[0-9]*",
														},
													}}
													onChange={e => {
														const value =
															e.target.value;
														if (
															!/^\d*$/.test(value)
														)
															return;
														handleLeadChange(
															"marksObtained",
															value
														);
													}}
												/>
												<TextField
													label="Date of Test"
													fullWidth
													size="small"
													type="date"
													value={leadForm.dateOfTest}
													onChange={e =>
														handleLeadChange(
															"dateOfTest",
															e.target.value
														)
													}
													slotProps={{
														inputLabel: {
															shrink: true,
														},
													}}
												/>
											</Stack>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													label="Place of Test"
													fullWidth
													size="small"
													value={leadForm.placeOfTest}
													onChange={e =>
														handleLeadChange(
															"placeOfTest",
															e.target.value
														)
													}
												/>
												{access.isAdmin && (
													<TextField
														select
														label="Source of Lead"
														fullWidth
														size="small"
														value={
															leadForm.sourceOfLead
														}
														onChange={e =>
															handleLeadChange(
																"sourceOfLead",
																e.target.value
															)
														}
													>
														{[
															"School",
															"TTN",
															"Data Handover",
															"BTL",
														].map(s => (
															<MenuItem
																key={s}
																value={s}
															>
																{s}
															</MenuItem>
														))}
													</TextField>
												)}
											</Stack>
											<Stack
												direction={{
													xs: "column",
													sm: "row",
												}}
												spacing={2}
											>
												<TextField
													select
													label="Interested in Engineering"
													fullWidth
													size="small"
													value={
														leadForm.interestedInEngineering
													}
													onChange={e =>
														handleLeadChange(
															"interestedInEngineering",
															e.target.value
														)
													}
												>
													<MenuItem value="">
														Unknown
													</MenuItem>
													<MenuItem value="true">
														Yes
													</MenuItem>
													<MenuItem value="false">
														No
													</MenuItem>
												</TextField>
												<TextField
													select
													label="Bootcamp Attended"
													fullWidth
													size="small"
													value={
														leadForm.bootCampAttended
													}
													onChange={e =>
														handleLeadChange(
															"bootCampAttended",
															e.target.value
														)
													}
												>
													<MenuItem value="">
														Unknown
													</MenuItem>
													<MenuItem value="true">
														Yes
													</MenuItem>
													<MenuItem value="false">
														No
													</MenuItem>
												</TextField>
											</Stack>
											{access.isAdmin && (
												<Autocomplete
													options={availableCallers}
													value={selectedCaller}
													onChange={(_e, value) =>
														setSelectedCaller(value)
													}
													getOptionLabel={c =>
														`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim()
													}
													isOptionEqualToValue={(
														o,
														v
													) => o._id === v._id}
													noOptionsText="No callers available"
													clearOnEscape
													renderOption={(
														props,
														option
													) => (
														<li {...props}>
															<Tooltip
																title={
																	option.email ||
																	"Email not available"
																}
																placement="bottom"
															>
																<span
																	style={{
																		width: "100%",
																	}}
																>
																	{`${option.firstName ?? ""} ${option.lastName ?? ""}`.trim()}
																</span>
															</Tooltip>
														</li>
													)}
													renderInput={params => (
														<TextField
															{...params}
															label="Assigned Caller"
															placeholder="Search or select caller..."
															size="small"
															helperText={
																!selectedCaller
																	? "No caller assigned"
																	: ""
															}
														/>
													)}
												/>
											)}
										</Stack>
									</Box>
								</Stack>
							)}
						</>
					)}
				</DialogContent>

				<DialogActions
					sx={{
						px: 3,
						py: 2,
						borderTop: "1px solid",
						borderColor: "divider",
						bgcolor: "background.paper",
					}}
				>
					<Button onClick={onClose} disabled={isLoading}>
						Cancel
					</Button>

					{isCallLog ? (
						<Button
							variant="contained"
							disableElevation
							disabled={callLoading}
							onClick={handleCallLogButtonClick}
							startIcon={
								callLoading ? (
									<CircularProgress
										size={16}
										color="inherit"
									/>
								) : (
									<SaveOutlinedIcon fontSize="small" />
								)
							}
						>
							{callLoading ? "Saving..." : "Save Call Log"}
						</Button>
					) : (
						<Button
							variant="contained"
							disableElevation
							disabled={leadLoading}
							onClick={handleEditLeadButtonClick}
							startIcon={
								leadLoading ? (
									<CircularProgress
										size={16}
										color="inherit"
									/>
								) : (
									<SaveOutlinedIcon fontSize="small" />
								)
							}
						>
							{leadLoading ? "Saving..." : "Update Lead"}
						</Button>
					)}
				</DialogActions>
			</Dialog>

			<Dialog
				open={confirmCallLogOpen}
				onClose={() => setConfirmCallLogOpen(false)}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
					Save Call Log
				</DialogTitle>
				<DialogContent>
					<Typography variant="body2" color="text.secondary">
						Are you sure you want to save the call log for{" "}
						<Typography
							component="span"
							variant="body2"
							fontWeight={600}
							color="text.primary"
						>
							{leadFullName || "this lead"}
						</Typography>
						?
					</Typography>
				</DialogContent>
				<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
					<Button
						onClick={() => setConfirmCallLogOpen(false)}
						disabled={callLoading}
					>
						Cancel
					</Button>
					<Button
						variant="contained"
						disableElevation
						disabled={callLoading}
						onClick={() => {
							setConfirmCallLogOpen(false);
							handleSaveCallLog();
						}}
					>
						{callLoading ? "Saving..." : "Yes, Save"}
					</Button>
				</DialogActions>
			</Dialog>

			<Dialog
				open={confirmEditLeadOpen}
				onClose={() => setConfirmEditLeadOpen(false)}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
					Update Lead
				</DialogTitle>
				<DialogContent>
					<Typography variant="body2" color="text.secondary">
						Are you sure you want to update the details for{" "}
						<Typography
							component="span"
							variant="body2"
							fontWeight={600}
							color="text.primary"
						>
							{leadFullName}
						</Typography>
						?
					</Typography>
				</DialogContent>
				<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
					<Button
						onClick={() => setConfirmEditLeadOpen(false)}
						disabled={leadLoading}
					>
						Cancel
					</Button>
					<Button
						variant="contained"
						disableElevation
						disabled={leadLoading}
						onClick={() => {
							setConfirmEditLeadOpen(false);
							handleSaveLeadInfo();
						}}
					>
						{leadLoading ? "Saving..." : "Yes, Update"}
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
};

export default EditLeadDialog;
