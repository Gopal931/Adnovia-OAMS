import { useEffect, useState } from "react";
import {
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	Stack,
	Button,
	MenuItem,
	Autocomplete,
	Typography,
} from "@mui/material";
import { isAxiosError } from "axios";
import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";
import type { LeadRow, CampaignAssignedCaller } from "../../types/index";

type LeadForm = {
	firstName: string;
	middleName: string;
	lastName: string;
	leadStatus: string;
	studentMobile: string;
	parentMobile: string;
	whatsappNumber: string;
	city: string;
	class: string;
	stream: string;
	schoolName: string;
	sourceOfLead: string;
};

const defaultForm: LeadForm = {
	firstName: "",
	middleName: "",
	lastName: "",
	leadStatus: "New",
	studentMobile: "",
	parentMobile: "",
	whatsappNumber: "",
	city: "",
	class: "",
	stream: "",
	schoolName: "",
	sourceOfLead: "",
};

type Props = {
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	leadToEdit?: LeadRow | null;
	availableCallers: CampaignAssignedCaller[];
};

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

	useEffect(() => {
		if (!open) return;

		if (leadToEdit) {
			setForm({
				firstName: leadToEdit.firstName ?? "",
				middleName: leadToEdit.middleName ?? "",
				lastName: leadToEdit.lastName ?? "",
				leadStatus: leadToEdit.leadStatus ?? "New",
				studentMobile: leadToEdit.studentMobile ?? "",
				parentMobile: leadToEdit.parentMobile ?? "",
				whatsappNumber: leadToEdit.whatsappNumber ?? "",
				city: leadToEdit.city ?? "",
				class: leadToEdit.class ?? "",
				stream: leadToEdit.stream ?? "",
				schoolName: leadToEdit.schoolName ?? "",
				sourceOfLead: leadToEdit.sourceOfLead ?? "",
			});
			const alreadyAssigned =
				availableCallers.find(
					caller => caller._id === leadToEdit.assignedCaller?._id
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
		if (!form.firstName.trim())
			newErrors.firstName = "First name is required";
		if (!form.studentMobile.trim() && !form.parentMobile.trim()) {
			newErrors.studentMobile = "At least one mobile number is required";
		}
		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async () => {
		if (!validate()) return;
		if (!leadToEdit?._id) return;
		setConfirmOpen(true);
	};

	const handleConfirmUpdate = async () => {
		setLoading(true);
		try {
			await apiClient.put(`/api/lead/update-lead/${leadToEdit!._id}`, {
				...form,
				callerId: selectedCaller?._id ?? undefined,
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

	return (
		<Dialog
			open={open}
			onClose={onClose}
			fullWidth
			maxWidth="sm"
			slotProps={{
				paper: {
					sx: { borderRadius: 2 },
				},
			}}
		>
			<DialogTitle sx={{ fontWeight: 600, fontSize: 20, pb: 1 }}>
				Edit Lead
			</DialogTitle>

			<DialogContent>
				<Stack spacing={2} mt={1}>
					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<TextField
							label="First Name"
							fullWidth
							required
							size="small"
							value={form.firstName}
							error={!!errors.firstName}
							helperText={errors.firstName}
							onChange={e =>
								handleChange("firstName", e.target.value)
							}
						/>
						<TextField
							label="Middle Name"
							fullWidth
							size="small"
							value={form.middleName}
							onChange={e =>
								handleChange("middleName", e.target.value)
							}
						/>
						<TextField
							label="Last Name"
							fullWidth
							size="small"
							value={form.lastName}
							onChange={e =>
								handleChange("lastName", e.target.value)
							}
						/>
					</Stack>

					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<TextField
							label="Student Mobile"
							fullWidth
							size="small"
							value={form.studentMobile}
							error={!!errors.studentMobile}
							helperText={errors.studentMobile}
							onChange={e =>
								handleChange("studentMobile", e.target.value)
							}
						/>
						<TextField
							label="Parent Mobile"
							fullWidth
							size="small"
							value={form.parentMobile}
							onChange={e =>
								handleChange("parentMobile", e.target.value)
							}
						/>
						<TextField
							label="WhatsApp Number"
							fullWidth
							size="small"
							value={form.whatsappNumber}
							onChange={e =>
								handleChange("whatsappNumber", e.target.value)
							}
						/>
					</Stack>

					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<TextField
							label="City"
							fullWidth
							size="small"
							value={form.city}
							onChange={e => handleChange("city", e.target.value)}
						/>
						<TextField
							label="Source of Lead"
							fullWidth
							size="small"
							value={form.sourceOfLead}
							onChange={e =>
								handleChange("sourceOfLead", e.target.value)
							}
						/>
					</Stack>

					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<TextField
							select
							label="Class"
							fullWidth
							size="small"
							value={form.class}
							onChange={e =>
								handleChange("class", e.target.value)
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
							onChange={e =>
								handleChange("stream", e.target.value)
							}
						>
							{["Science", "Commerce", "Arts"].map(s => (
								<MenuItem key={s} value={s}>
									{s}
								</MenuItem>
							))}
						</TextField>
						<TextField
							select
							label="Lead Status"
							fullWidth
							size="small"
							value={form.leadStatus}
							onChange={e =>
								handleChange("leadStatus", e.target.value)
							}
						>
							{[
								"New",
								"Contacted",
								"Interested",
								"Not Interested",
								"Converted",
							].map(s => (
								<MenuItem key={s} value={s}>
									{s}
								</MenuItem>
							))}
						</TextField>
					</Stack>

					{/* School + Caller — unchanged */}
					<TextField
						label="School Name"
						fullWidth
						size="small"
						value={form.schoolName}
						onChange={e =>
							handleChange("schoolName", e.target.value)
						}
					/>
					<Autocomplete
						options={availableCallers}
						value={selectedCaller}
						onChange={(_e, value) => setSelectedCaller(value)}
						getOptionLabel={caller =>
							`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim()
						}
						isOptionEqualToValue={(option, value) =>
							option._id === value._id
						}
						noOptionsText="No callers available"
						clearOnEscape
						renderInput={params => (
							<TextField
								{...params}
								label="Assigned Caller"
								placeholder="Search or select caller..."
								size="small"
								helperText={
									!selectedCaller ? "No caller assigned" : ""
								}
							/>
						)}
					/>
				</Stack>
			</DialogContent>

			<DialogActions sx={{ px: 3, pb: 2.5 }}>
				<Button onClick={onClose} disabled={loading}>
					Cancel
				</Button>
				<Button
					variant="contained"
					disableElevation
					disabled={loading}
					onClick={handleSubmit}
					sx={{
						"&.Mui-disabled": {
							backgroundColor: "primary.main",
							color: "white",
						},
					}}
				>
					{loading ? "Updating..." : "Update"}
				</Button>
			</DialogActions>
			<Dialog
				open={confirmOpen}
				onClose={() => {
					if (loading) return;
					setConfirmOpen(false);
				}}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
					Confirm Update
				</DialogTitle>

				<DialogContent>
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
		</Dialog>
	);
};

export default EditLeadModel;
