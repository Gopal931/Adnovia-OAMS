import { useEffect, useState } from "react";
import {
	Autocomplete,
	Box,
	Button,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	IconButton,
	MenuItem,
	TextField,
	Typography,
	useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useNotification } from "../../contexts/NotificationContext";
import apiClient from "../../config/axios";
import { OUTREACH_REASONS, type AssignmentReason } from "../../constants";
import type { memberRef, OutreachAssignment } from "../../types";

interface OutreachForm {
	locationType: string;
	centerName: string;
	city: string;
	address: string;
	reviewer: memberRef | null;
	reason: AssignmentReason | "";
	date: string;
	executive: memberRef | null;
	members: memberRef[];
}

interface Props {
	open: boolean;
	onClose: () => void;
	onSuccess: () => void;
	assignmentToEdit?: OutreachAssignment | null;
}

const defaultForm: OutreachForm = {
	locationType: "",
	centerName: "",
	city: "",
	address: "",
	reviewer: null,
	reason: "",
	date: "",
	executive: null,
	members: [],
};

const OutreachModal = ({
	open,
	onClose,
	onSuccess,
	assignmentToEdit = null,
}: Props) => {
	const theme = useTheme();
	const isEditMode = Boolean(assignmentToEdit?._id);
	const { showNotification } = useNotification();

	const [executives, setExecutives] = useState<memberRef[]>([]);
	const [reviewers, setReviewers] = useState<memberRef[]>([]);
	const [dropdownsLoading, setDropdownsLoading] = useState(false);

	const [form, setForm] = useState<OutreachForm>(defaultForm);
	const [formErrors, setFormErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (!open) return;

		(async () => {
			setDropdownsLoading(true);
			try {
				const response = await apiClient.get("/api/users/get-users", {
					params: {
						page: 1,
						limit: 50,
					},
				});

				setExecutives(response.data.data);
				setReviewers(response.data.data);
			} catch (error) {
				console.error("Something went wrong", error);
			} finally {
				setDropdownsLoading(false);
			}
		})();
	}, [open]);

	useEffect(() => {
		if (!open) return;

		if (assignmentToEdit) {
			setForm({
				locationType: assignmentToEdit.location?.locationType ?? "",
				centerName: assignmentToEdit.location?.name ?? "",
				city: assignmentToEdit.location?.city ?? "",
				address: assignmentToEdit.location?.address ?? "",
				reviewer:
					assignmentToEdit.reviewedBy ??
					(reviewers.find(
						r => r._id === assignmentToEdit.reviewedBy?._id
					) ||
						null),
				reason: assignmentToEdit.reason ?? "",
				date: assignmentToEdit.date
					? assignmentToEdit.date.split("T")[0]
					: "",
				executive:
					assignmentToEdit.executive_details ??
					(executives.find(
						e => e._id === assignmentToEdit.executive_details?._id
					) ||
						null),
				members: assignmentToEdit.members ?? [],
			});
			setFormErrors({});
			return;
		}

		setForm(defaultForm);
		setFormErrors({});
	}, [open, assignmentToEdit, reviewers, executives]);

	const clearError = (key: string) =>
		setFormErrors(prev => ({ ...prev, [key]: "" }));

	const handleChange = (
		field: keyof OutreachForm,
		value: string | memberRef | null | memberRef[]
	) => {
		setForm(prev => ({
			...prev,
			[field]: value,
		}));
		clearError(field);
	};

	const resetForm = () => {
		setForm(defaultForm);
		setFormErrors({});
	};

	const handleClose = () => {
		resetForm();
		onClose();
	};

	const todayStr = new Date().toISOString().split("T")[0];

	const handleSubmit = async () => {
		const errors: Record<string, string> = {};

		if (!form.locationType) errors.locationType = "Required";
		if (!form.centerName) errors.centerName = "Required";
		if (!form.city) errors.city = "Required";
		if (!form.address) errors.address = "Required";
		if (!form.reviewer) errors.reviewer = "Required";
		if (!form.reason) errors.reason = "Required";
		if (!form.date) errors.date = "Required";
		if (!form.executive) errors.executive = "Required";

		setFormErrors(errors);
		if (Object.keys(errors).length) return;

		setSubmitting(true);
		try {
			const assignment_details = {
				locationType: form.locationType,
				centerName: form.centerName,
				city: form.city,
				address: form.address,
				reviewedBy: form.reviewer!._id,
				reason: form.reason,
				date: form.date,
				executive: form.executive!._id,
				members: form.members.map(member => member._id),
			};

			if (isEditMode && assignmentToEdit?._id) {
				await apiClient.put(
					`/api/outreach/assignments/${assignmentToEdit.location._id}`,
					assignment_details
				);
			} else {
				await apiClient.post(
					"/api/outreach/assignments",
					assignment_details
				);
			}
			showNotification(
				isEditMode
					? "Outreach assignment updated successfully"
					: "Outreach assignment created successfully",
				"success"
			);

			handleClose();
			onSuccess();
		} catch (error) {
			console.error("Submit failed", error);
		} finally {
			setSubmitting(false);
		}
	};

	// ── Derived option lists (mutual exclusion) ───────────────────────────────
	const memberIds = new Set(form.members.map(m => m._id));

	const reviewerOptions = reviewers.filter(
		r => r._id !== form.executive?._id && !memberIds.has(r._id)
	);

	const executiveOptions = executives.filter(
		e => e._id !== form.reviewer?._id && !memberIds.has(e._id)
	);

	const membersOptions = executives.filter(
		e => e._id !== form.executive?._id && e._id !== form.reviewer?._id
	);

	// ── Render ────────────────────────────────────────────────────────────────
	return (
		<Dialog
			open={open}
			onClose={handleClose}
			fullWidth
			maxWidth="sm"
			slotProps={{
				paper: { sx: { borderRadius: 2 } },
			}}
		>
			{/* Title */}
			<DialogTitle
				sx={{
					display: "flex",
					alignItems: "flex-start",
					justifyContent: "space-between",
					pb: 1,
				}}
			>
				<Box>
					<Typography variant="h6" fontWeight={600}>
						{isEditMode
							? "Edit Outreach Assignment"
							: "Assign New Outreach"}
					</Typography>
					<Typography variant="caption" color="text.secondary">
						{isEditMode
							? "Update the outreach assignment details."
							: "Create a new outreach task and assign it to an executive."}
					</Typography>
				</Box>
				<IconButton onClick={handleClose} size="small" sx={{ mt: 0.5 }}>
					<CloseIcon fontSize="small" />
				</IconButton>
			</DialogTitle>

			{/* Fields */}
			<DialogContent
				sx={{
					pt: "12px !important",
					display: "flex",
					flexDirection: "column",
					gap: 2.5,
				}}
			>
				{/* Location Type */}
				<TextField
					select
					label="Location Type"
					required
					size="small"
					value={form.locationType}
					onChange={e => {
						handleChange("locationType", e.target.value);
						handleChange("centerName", "");
						handleChange("address", "");
					}}
					error={!!formErrors.locationType}
					helperText={formErrors.locationType}
				>
					<MenuItem value="institute">Institute</MenuItem>
					<MenuItem value="shop">Shop</MenuItem>
				</TextField>

				{/* Center Name — label changes by type */}
				{form.locationType && (
					<TextField
						label={
							form.locationType === "shop"
								? "Shop Name"
								: "Institute Name"
						}
						required
						size="small"
						value={form.centerName}
						onChange={e => {
							handleChange("centerName", e.target.value);
						}}
						error={!!formErrors.centerName}
						helperText={formErrors.centerName}
					/>
				)}

				{/* City */}
				{form.locationType && (
					<TextField
						label="City"
						required
						size="small"
						value={form.city}
						onChange={e => {
							handleChange("city", e.target.value);
						}}
						error={!!formErrors.city}
						helperText={formErrors.city}
					/>
				)}

				{/* Address / Place */}
				{form.locationType && (
					<TextField
						label={
							form.locationType === "shop" ? "Place" : "Address"
						}
						required
						size="small"
						value={form.address}
						onChange={e => {
							handleChange("address", e.target.value);
						}}
						error={!!formErrors.address}
						helperText={formErrors.address}
					/>
				)}

				{/* Reviewer */}
				<Autocomplete
					options={reviewerOptions}
					loading={dropdownsLoading}
					getOptionLabel={o => `${o.firstName} ${o.lastName}`}
					value={form.reviewer}
					onChange={(_, v) => {
						handleChange("reviewer", v);
					}}
					renderInput={params => (
						<TextField
							{...params}
							label="Reviewer"
							required
							size="small"
							placeholder="Select reviewer"
							error={!!formErrors.reviewer}
							helperText={formErrors.reviewer}
						/>
					)}
				/>

				{/* Reason */}
				<TextField
					select
					label="Reason of visit"
					required
					size="small"
					value={form.reason}
					onChange={e => {
						handleChange(
							"reason",
							e.target.value as AssignmentReason
						);
					}}
					error={!!formErrors.reason}
					helperText={formErrors.reason}
				>
					{OUTREACH_REASONS.map(r => (
						<MenuItem key={r} value={r}>
							{r}
						</MenuItem>
					))}
				</TextField>

				{/* Date */}
				<TextField
					label="Date"
					type="date"
					required
					size="small"
					value={form.date}
					onChange={e => {
						handleChange("date", e.target.value);
					}}
					slotProps={{
						inputLabel: { shrink: true },
						htmlInput: { min: todayStr },
					}}
					error={!!formErrors.date}
					helperText={formErrors.date}
				/>

				{/* Executive */}
				<Autocomplete
					options={executiveOptions}
					loading={dropdownsLoading}
					getOptionLabel={o => `${o.firstName} ${o.lastName}`}
					value={form.executive}
					onChange={(_, v) => {
						handleChange("executive", v);
					}}
					renderInput={params => (
						<TextField
							{...params}
							label="Outreach Executive"
							required
							size="small"
							error={!!formErrors.executive}
							helperText={formErrors.executive}
						/>
					)}
				/>

				{/* Members */}
				<Autocomplete
					multiple
					options={membersOptions}
					getOptionLabel={o => `${o.firstName} ${o.lastName}`}
					value={form.members}
					onChange={(_, v) => handleChange("members", v)}
					renderInput={params => (
						<TextField
							{...params}
							label="Members (optional)"
							size="small"
							placeholder="Select members"
						/>
					)}
				/>
			</DialogContent>

			{/* Actions */}
			<DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
				<Button onClick={handleClose} variant="outlined">
					Cancel
				</Button>
				<Button
					variant="contained"
					color="primary"
					onClick={handleSubmit}
					disabled={submitting}
					sx={{ minWidth: 148, fontWeight: 600 }}
				>
					{submitting ? (
						<CircularProgress
							size={18}
							sx={{ color: theme.palette.common.white }}
						/>
					) : isEditMode ? (
						"Update Assignment"
					) : (
						"Create Assignment"
					)}
				</Button>
			</DialogActions>
		</Dialog>
	);
};

export default OutreachModal;
