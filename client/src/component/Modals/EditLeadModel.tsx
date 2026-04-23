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
} from "@mui/material";
import { isAxiosError } from "axios";
import CloseIcon from "@mui/icons-material/Close";
import IconButton from "@mui/material/IconButton";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import PhoneCallbackIcon from "@mui/icons-material/PhoneCallback";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";
import type { LeadRow, CampaignAssignedCaller } from "../../types/index";
import { useAuth } from "../../contexts/AuthContext";
import { getAccess } from "../../layout/accessRules";
import { callingStatusNumToStr } from "../../constants/index";
import type { LeadForm } from "../../types/index";
import { leadStatusColor } from "../common/index";

const defaultForm: LeadForm = {
	firstName: "",
	middleName: "",
	lastName: "",
	leadStatus: "5",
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
	remarks: "",
};

const TAB0_FIELDS = ["remarks"];
const TAB1_FIELDS = [
	"firstName",
	"city",
	"class",
	"stream",
	"schoolName",
	"contactPerson",
	"studentMobile",
];

type Props = {
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	leadToEdit?: LeadRow | null;
	availableCallers: CampaignAssignedCaller[];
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

const EditLeadModel = ({
	open,
	onClose,
	onSuccess,
	leadToEdit,
	availableCallers,
}: Props) => {
	const { showNotification } = useNotification();
	const [form, setForm] = useState<LeadForm>(defaultForm);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [loading, setLoading] = useState(false);
	const [selectedCaller, setSelectedCaller] =
		useState<CampaignAssignedCaller | null>(null);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [recordingFile, setRecordingFile] = useState<File | null>(null);
	const [activeTab, setActiveTab] = useState(0);
	const { user } = useAuth();
	const access = getAccess(user!);

	useEffect(() => {
		if (!open) return;
		setActiveTab(0);
		setRecordingFile(null);
		if (leadToEdit) {
			setForm({
				firstName: leadToEdit.firstName ?? "",
				middleName: leadToEdit.middleName ?? "",
				lastName: leadToEdit.lastName ?? "",
				leadStatus:
					leadToEdit.leadStatus !== undefined
						? String(leadToEdit.leadStatus)
						: "5",
				studentMobile: leadToEdit.studentMobile ?? "",
				parentMobile: leadToEdit.parentMobile ?? "",
				whatsappNumber: leadToEdit.whatsappNumber ?? "",
				city: leadToEdit.city ?? "",
				class: leadToEdit.class ?? "",
				stream: leadToEdit.stream ?? "",
				schoolName: leadToEdit.schoolName ?? "",
				sourceOfLead: leadToEdit.sourceOfLead ?? "",
				contactPerson: leadToEdit.contactPerson ?? "",
				marksObtained:
					leadToEdit.marksObtained !== undefined
						? String(leadToEdit.marksObtained)
						: "",
				dateOfTest: leadToEdit.dateOfTest
					? leadToEdit.dateOfTest.slice(0, 10)
					: "",
				placeOfTest: leadToEdit.placeOfTest ?? "",
				interestedInEngineering:
					leadToEdit.interestedInEngineering !== undefined
						? String(leadToEdit.interestedInEngineering)
						: "",
				bootCampAttended:
					leadToEdit.bootCampAttended !== undefined
						? String(leadToEdit.bootCampAttended)
						: "",
				remarks: (() => {
					const remarks = leadToEdit?.remarks ?? [];
					const lastRemark = remarks[remarks.length - 1];
					return lastRemark?.message ?? "";
				})(),
			});
			const alreadyAssigned =
				availableCallers.find(
					caller =>
						caller._id ===
						leadToEdit.assignedCaller?._id?.toString()
				) ?? null;
			setSelectedCaller(alreadyAssigned);
		} else {
			setForm(defaultForm);
			setSelectedCaller(null);
		}
		setErrors({});
	}, [open, leadToEdit, availableCallers]);

	const handleChange = (field: string, value: string) => {
		setForm(prev => ({ ...prev, [field]: value }));
		setErrors(prev => ({ ...prev, [field]: "" }));
	};

	const validate = () => {
		const newErrors: Record<string, string> = {};
		if (!form.remarks.trim()) newErrors.remarks = "Remark is required";
		if (!form.firstName.trim())
			newErrors.firstName = "First name is required";
		// if (access.isAdmin && !form.sourceOfLead.trim())
		// 	newErrors.sourceOfLead = "Source of lead is required";
		if (!form.city.trim()) newErrors.city = "City is required";
		if (!form.class) newErrors.class = "Class is required";
		if (!form.stream) newErrors.stream = "Stream is required";
		if (!form.schoolName.trim())
			newErrors.schoolName = "School name is required";
		if (!form.contactPerson.trim())
			newErrors.contactPerson = "Contact person is required";
		if (
			!form.studentMobile.trim() &&
			!form.parentMobile.trim() &&
			!form.whatsappNumber.trim()
		)
			newErrors.studentMobile = "At least one mobile number is required";
		setErrors(newErrors);
		return newErrors;
	};

	const handleSubmit = async () => {
		const newErrors = validate();
		if (Object.keys(newErrors).length > 0) {
			const hasTab1Error = TAB1_FIELDS.some(f => newErrors[f]);
			const hasTab0Error = TAB0_FIELDS.some(f => newErrors[f]);
			if (hasTab1Error) setActiveTab(1);
			else if (hasTab0Error) setActiveTab(0);
			return;
		}
		if (!leadToEdit?._id) return;
		setConfirmOpen(true);
	};

	const handleConfirmUpdate = async () => {
		setLoading(true);
		try {
			let callRecordingUrl: string | undefined = undefined;

			if (recordingFile) {
				const { data } = await apiClient.get(
					"/api/lead/recording-upload-url",
					{
						params: {
							leadId: leadToEdit!._id,
							filename: recordingFile.name,
						},
					}
				);

				const formData = new FormData();
				Object.keys(data.presignedUrl.fields).forEach(key => {
					const value = data.presignedUrl.fields[key];
					formData.set(key, value);
				});

				formData.append("file", recordingFile);

				await fetch(data.presignedUrl.url, {
					method: "POST",
					body: formData,
				});
				callRecordingUrl = data.fileUrl;
			}

			await apiClient.put(`/api/lead/update-lead/${leadToEdit!._id}`, {
				...form,
				marksObtained: form.marksObtained
					? Number(form.marksObtained)
					: undefined,
				interestedInEngineering:
					form.interestedInEngineering === "true"
						? true
						: form.interestedInEngineering === "false"
							? false
							: undefined,
				bootCampAttended:
					form.bootCampAttended === "true"
						? true
						: form.bootCampAttended === "false"
							? false
							: undefined,
				remarks: form.remarks.trim(),
				callerId: selectedCaller?._id ?? undefined,
				...(callRecordingUrl ? { callRecordingUrl } : {}),
			});

			showNotification("Lead updated successfully", "success");
			setConfirmOpen(false);
			await onSuccess?.();
			onClose();
		} catch (error) {
			if (isAxiosError(error)) {
				showNotification(
					error.response?.data?.message || "Failed to update lead",
					"error"
				);
			} else {
				showNotification("Something went wrong", "error");
			}
		} finally {
			setLoading(false);
		}
	};

	const leadFullName = [leadToEdit?.firstName, leadToEdit?.lastName]
		.filter(Boolean)
		.join(" ");

	return (
		<>
			<Dialog
				open={open}
				onClose={onClose}
				fullWidth
				maxWidth="sm"
				slotProps={{
					paper: { sx: { overflow: "hidden" } },
				}}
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
							}}
						>
							<EditOutlinedIcon fontSize="small" />
						</Avatar>
						<Box>
							<Typography
								variant="h6"
								fontWeight={700}
								lineHeight={1.2}
							>
								Edit Lead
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
					<IconButton size="small" onClick={onClose}>
						<CloseIcon fontSize="small" />
					</IconButton>
				</Box>

				<Box
					sx={{
						px: 3,
						py: 1.5,
						borderBottom: "1px solid",
						borderColor: "divider",
					}}
				>
					<Box
						sx={{
							display: "flex",
							bgcolor: "background.default",
							borderRadius: 2,
							p: 0.5,
							gap: 0.5,
						}}
					>
						{[
							{
								label: "Call Info",
								icon: (
									<PhoneCallbackIcon sx={{ fontSize: 16 }} />
								),
								fields: TAB0_FIELDS,
							},
							{
								label: "Lead Info",
								icon: (
									<MenuBookOutlinedIcon
										sx={{ fontSize: 16 }}
									/>
								),
								fields: TAB1_FIELDS,
							},
						].map((tab, i) => {
							const hasError = tab.fields.some(f => errors[f]);
							return (
								<Box
									key={tab.label}
									onClick={() => setActiveTab(i)}
									sx={{
										flex: 1,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										gap: 0.75,
										py: 0.75,
										borderRadius: 1.5,
										cursor: "pointer",
										fontSize: 14,
										fontWeight: activeTab === i ? 600 : 400,
										color:
											activeTab === i
												? "primary.main"
												: "text.secondary",
										bgcolor:
											activeTab === i
												? "background.paper"
												: "transparent",
										boxShadow:
											activeTab === i
												? "0 1px 4px rgba(0,0,0,0.08)"
												: "none",
										transition: "all 0.15s ease",
										userSelect: "none",
										position: "relative",
									}}
								>
									{tab.icon}
									{tab.label}

									{hasError && (
										<Box
											sx={{
												width: 7,
												height: 7,
												borderRadius: "50%",
												bgcolor: "error.main",
												position: "absolute",
												top: 6,
												right: 10,
											}}
										/>
									)}
								</Box>
							);
						})}
					</Box>
				</Box>

				<DialogContent sx={{ px: 3, py: 3 }}>
					{activeTab === 0 && (
						<Stack spacing={2}>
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
									value={form.leadStatus}
									onChange={e =>
										handleChange(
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
															Number(value)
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
														overflowY: "auto",
													},
												},
											},
										},
									}}
								>
									{Object.entries(callingStatusNumToStr).map(
										([num, label]) => (
											<MenuItem key={num} value={num}>
												<Stack
													direction="row"
													alignItems="center"
													spacing={1}
												>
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
												</Stack>
											</MenuItem>
										)
									)}
								</TextField>
							</Box>

							<Box>
								<Typography
									variant="body2"
									fontWeight={600}
									mb={0.75}
								>
									Add Remark
								</Typography>
								<TextField
									fullWidth
									size="small"
									required
									multiline
									rows={3}
									placeholder="What happened on the call? Add notes here..."
									value={form.remarks}
									error={!!errors.remarks}
									helperText={
										errors.remarks ||
										`${form.remarks.length}/1000`
									}
									onChange={e => {
										if (e.target.value.length <= 1000)
											handleChange(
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
											"border-color 0.15s ease, background-color 0.15s ease",
										"&:hover": {
											borderColor: "primary.main",
										},
									}}
								>
									<input
										type="file"
										hidden
										// accept="audio/mp3,audio/wav,audio/m4a,audio/MPEG,audio/*"
										onChange={e => {
											const file = e.target.files?.[0];
											if (file) setRecordingFile(file);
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
										onClick={() => setRecordingFile(null)}
									>
										Remove
									</Button>
								)}
							</Box>
						</Stack>
					)}

					{activeTab === 1 && (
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
									direction={{ xs: "column", sm: "row" }}
									spacing={2}
								>
									<TextField
										label="First Name"
										fullWidth
										required
										size="small"
										value={form.firstName}
										error={!!errors.firstName}
										helperText={errors.firstName}
										onChange={e =>
											handleChange(
												"firstName",
												e.target.value
											)
										}
									/>
									<TextField
										label="Middle Name"
										fullWidth
										size="small"
										value={form.middleName}
										onChange={e =>
											handleChange(
												"middleName",
												e.target.value
											)
										}
									/>
									<TextField
										label="Last Name"
										fullWidth
										size="small"
										value={form.lastName}
										onChange={e =>
											handleChange(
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
									direction={{ xs: "column", sm: "row" }}
									spacing={2}
								>
									<TextField
										label="Student Mobile"
										fullWidth
										size="small"
										value={form.studentMobile}
										error={!!errors.studentMobile}
										helperText={errors.studentMobile}
										slotProps={{
											htmlInput: {
												inputMode: "numeric",
												pattern: "[0-9]*",
											},
										}}
										onChange={e =>
											handleChange(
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
										value={form.parentMobile}
										slotProps={{
											htmlInput: {
												inputMode: "numeric",
												pattern: "[0-9]*",
											},
										}}
										onChange={e =>
											handleChange(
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
										value={form.whatsappNumber}
										slotProps={{
											htmlInput: {
												inputMode: "numeric",
												pattern: "[0-9]*",
											},
										}}
										onChange={e =>
											handleChange(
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
										direction={{ xs: "column", sm: "row" }}
										spacing={2}
									>
										<TextField
											label="City"
											fullWidth
											size="small"
											value={form.city}
											error={!!errors.city}
											helperText={errors.city}
											onChange={e =>
												handleChange(
													"city",
													e.target.value
												)
											}
										/>
										<TextField
											label="Contact Person"
											fullWidth
											size="small"
											value={form.contactPerson}
											error={!!errors.contactPerson}
											helperText={errors.contactPerson}
											onChange={e =>
												handleChange(
													"contactPerson",
													e.target.value
												)
											}
										/>
									</Stack>
									<Stack
										direction={{ xs: "column", sm: "row" }}
										spacing={2}
									>
										<TextField
											select
											label="Class"
											fullWidth
											size="small"
											value={form.class}
											error={!!errors.class}
											helperText={errors.class}
											onChange={e =>
												handleChange(
													"class",
													e.target.value
												)
											}
										>
											{["11", "12"].map(c => (
												<MenuItem key={c} value={c}>
													Class {c}
												</MenuItem>
											))}
										</TextField>
										<TextField
											select
											label="Stream"
											fullWidth
											size="small"
											value={form.stream}
											error={!!errors.stream}
											helperText={errors.stream}
											onChange={e =>
												handleChange(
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
												<MenuItem key={s} value={s}>
													{s}
												</MenuItem>
											))}
										</TextField>
									</Stack>
									<TextField
										label="School Name"
										fullWidth
										size="small"
										value={form.schoolName}
										error={!!errors.schoolName}
										helperText={errors.schoolName}
										onChange={e =>
											handleChange(
												"schoolName",
												e.target.value
											)
										}
									/>
									<Stack
										direction={{ xs: "column", sm: "row" }}
										spacing={2}
									>
										<TextField
											label="Marks Obtained"
											fullWidth
											size="small"
											type="number"
											value={form.marksObtained}
											onChange={e =>
												handleChange(
													"marksObtained",
													e.target.value
												)
											}
										/>
										<TextField
											label="Date of Test"
											fullWidth
											size="small"
											type="date"
											value={form.dateOfTest}
											onChange={e =>
												handleChange(
													"dateOfTest",
													e.target.value
												)
											}
											slotProps={{
												inputLabel: { shrink: true },
											}}
										/>
									</Stack>
									<Stack
										direction={{ xs: "column", sm: "row" }}
										spacing={2}
									>
										<TextField
											label="Place of Test"
											fullWidth
											size="small"
											value={form.placeOfTest}
											onChange={e =>
												handleChange(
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
												value={form.sourceOfLead}
												onChange={e =>
													handleChange(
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
													<MenuItem key={s} value={s}>
														{s}
													</MenuItem>
												))}
											</TextField>
										)}
									</Stack>
									<Stack
										direction={{ xs: "column", sm: "row" }}
										spacing={2}
									>
										<TextField
											select
											label="Interested in Engineering"
											fullWidth
											size="small"
											value={form.interestedInEngineering}
											onChange={e =>
												handleChange(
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
											value={form.bootCampAttended}
											onChange={e =>
												handleChange(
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
											getOptionLabel={caller =>
												`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim()
											}
											isOptionEqualToValue={(
												option,
												value
											) => option._id === value._id}
											noOptionsText="No callers available"
											clearOnEscape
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
					<Button onClick={onClose} disabled={loading}>
						Cancel
					</Button>
					<Button
						variant="contained"
						disableElevation
						disabled={loading}
						onClick={handleSubmit}
					>
						{loading ? "Updating..." : "Update Lead"}
					</Button>
				</DialogActions>
			</Dialog>

			<Dialog
				open={confirmOpen}
				onClose={() => {
					if (loading) return;
					setConfirmOpen(false);
				}}
				maxWidth="xs"
				fullWidth
			>
				<Box sx={{ px: 3, pt: 2.5, pb: 1 }}>
					<Typography variant="h6" fontWeight={600}>
						Confirm Update
					</Typography>
				</Box>
				<DialogContent sx={{ pt: 1 }}>
					<Typography variant="body2" color="text.secondary">
						Are you sure you want to update{" "}
						<Typography
							component="span"
							variant="body2"
							fontWeight={600}
							color="text.primary"
						>
							{leadToEdit
								? `${form.firstName} ${form.lastName}`.trim()
								: "this lead"}
						</Typography>
						?
					</Typography>
				</DialogContent>
				<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
					<Button
						onClick={() => setConfirmOpen(false)}
						disabled={loading}
					>
						Cancel
					</Button>
					<Button
						variant="contained"
						disableElevation
						disabled={loading}
						onClick={handleConfirmUpdate}
						sx={{
							"&.Mui-disabled": {
								backgroundColor: "primary.main",
								color: "white",
							},
						}}
					>
						{loading ? "Updating..." : "Confirm"}
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
};

export default EditLeadModel;
