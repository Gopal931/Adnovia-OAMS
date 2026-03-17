import { useEffect, useState } from "react";
import {
	Autocomplete,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	MenuItem,
	Stack,
	TextField,
} from "@mui/material";
import { isAxiosError } from "axios";

import apiClient from "../../config/axios";
import {
	campaignStatusValues,
	campaignTypeValues,
	roleValues,
} from "../../constants";
import { useNotification } from "../../contexts/NotificationContext";

import type { Campaign, CampaignAssignedCaller, User } from "../../types";

type Props = {
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	campaignToEdit?: Campaign | null;
};

type CampaignForm = {
	campaignName: string;
	campaignDescription: string;
	campaignType: string;
	campaignStatus: string;
	assignedToCaller: string[];
};

const defaultForm: CampaignForm = {
	campaignName: "",
	campaignDescription: "",
	campaignType: "",
	campaignStatus: campaignStatusValues.Active,
	assignedToCaller: [],
};

const getCallerId = (caller: string | CampaignAssignedCaller) =>
	typeof caller === "string" ? caller : caller._id;

const getCallerLabel = (
	caller: Pick<User, "_id" | "firstName" | "lastName" | "email">
) => {
	const fullName =
		`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim();
	return fullName || caller.email || caller._id;
};

function CreateCampaignModal({
	open,
	onClose,
	onSuccess,
	campaignToEdit = null,
}: Props) {
	const { showNotification } = useNotification();
	const [form, setForm] = useState<CampaignForm>(defaultForm);
	const [callers, setCallers] = useState<User[]>([]);
	const [loadingCallers, setLoadingCallers] = useState(false);
	const [errors, setErrors] = useState<Record<string, string>>({});

	const isEditMode = Boolean(campaignToEdit?._id);

	useEffect(() => {
		if (!open) {
			return;
		}

		if (campaignToEdit) {
			setForm({
				campaignName: campaignToEdit.campaignName ?? "",
				campaignDescription: campaignToEdit.campaignDescription ?? "",
				campaignType:
					campaignToEdit.campaignType ?? campaignTypeValues.Bootcamp,
				campaignStatus:
					campaignToEdit.campaignStatus ??
					campaignStatusValues.Active,
				assignedToCaller: (campaignToEdit.assignedToCaller ?? []).map(
					getCallerId
				),
			});
			setErrors({});
			return;
		}

		setForm(defaultForm);
		setErrors({});
	}, [campaignToEdit, open]);

	useEffect(() => {
		if (!open) {
			return;
		}

		const fetchCallers = async () => {
			setLoadingCallers(true);

			try {
				const res = await apiClient.get("/api/users/get-users", {
					params: {
						page: 1,
						limit: 500,
					},
				});

				const users: User[] = res.data.data ?? [];
				setCallers(
					users.filter(
						user =>
							user.role === roleValues.Caller && user.status === 1
					)
				);
			} catch (error) {
				const message = isAxiosError(error)
					? error.response?.data?.message ||
						error.response?.data?.error ||
						error.message
					: "Failed to load callers";

				showNotification(message, "error");
			} finally {
				setLoadingCallers(false);
			}
		};

		fetchCallers();
	}, [open, showNotification]);

	const handleChange = (
		field: keyof CampaignForm,
		value: string | string[]
	) => {
		setForm(prev => ({
			...prev,
			[field]: value,
		}));

		setErrors(prev => ({
			...prev,
			[field]: "",
		}));
	};

	const validate = () => {
		const newErrors: Record<string, string> = {};

		if (!form.campaignName.trim()) {
			newErrors.campaignName = "Campaign name is required";
		}

		if (!form.campaignType.trim()) {
			newErrors.campaignType = "Campaign type is required";
		}

		if (!form.campaignStatus.trim()) {
			newErrors.campaignStatus = "Campaign status is required";
		}

		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async () => {
		if (!validate()) {
			return;
		}

		try {
			if (isEditMode && campaignToEdit?._id) {
				await apiClient.put(
					`/api/campaigns/update-campaign/${campaignToEdit._id}`,
					form
				);
			} else {
				await apiClient.post("/api/campaigns/create-campaign", form);
			}

			setForm(defaultForm);
			showNotification(
				isEditMode
					? "Campaign updated successfully"
					: "Campaign created successfully",
				"success"
			);
			await onSuccess?.();
			onClose();
		} catch (error) {
			if (isAxiosError(error)) {
				const message =
					error.response?.data?.message ||
					error.response?.data?.error ||
					error.message ||
					"Failed to save campaign";
				showNotification(message, "error");
				return;
			}

			showNotification(
				"Something went wrong. Please try again.",
				"error"
			);
		}
	};

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
			<DialogTitle>
				{isEditMode ? "Edit Campaign" : "Create Campaign"}
			</DialogTitle>

			<DialogContent>
				<Stack spacing={2} mt={1}>
					<TextField
						label="Campaign Name"
						fullWidth
						required
						value={form.campaignName}
						error={!!errors.campaignName}
						helperText={errors.campaignName}
						onChange={event =>
							handleChange("campaignName", event.target.value)
						}
					/>

					<TextField
						label="Description"
						fullWidth
						multiline
						minRows={3}
						value={form.campaignDescription}
						error={!!errors.campaignDescription}
						helperText={errors.campaignDescription || "Optional"}
						onChange={event =>
							handleChange(
								"campaignDescription",
								event.target.value
							)
						}
					/>

					<TextField
						select
						label="Campaign Type"
						fullWidth
						required
						value={form.campaignType}
						error={!!errors.campaignType}
						helperText={errors.campaignType}
						onChange={event =>
							handleChange("campaignType", event.target.value)
						}
					>
						{Object.values(campaignTypeValues).map(type => (
							<MenuItem key={type} value={type}>
								{type}
							</MenuItem>
						))}
					</TextField>

					<TextField
						select
						label="Campaign Status"
						fullWidth
						required
						value={form.campaignStatus}
						error={!!errors.campaignStatus}
						helperText={errors.campaignStatus}
						onChange={event =>
							handleChange("campaignStatus", event.target.value)
						}
					>
						{Object.values(campaignStatusValues).map(status => (
							<MenuItem key={status} value={status}>
								{status}
							</MenuItem>
						))}
					</TextField>

					<Autocomplete
						multiple
						options={callers}
						loading={loadingCallers}
						disableCloseOnSelect
						filterSelectedOptions
						value={callers.filter(caller =>
							form.assignedToCaller.includes(caller._id)
						)}
						onChange={(_, selectedCallers) =>
							handleChange(
								"assignedToCaller",
								selectedCallers.map(caller => caller._id)
							)
						}
						getOptionLabel={option => getCallerLabel(option)}
						isOptionEqualToValue={(option, value) =>
							option._id === value._id
						}
						filterOptions={(options, state) => {
							const query = state.inputValue.trim().toLowerCase();

							if (!query) {
								return options;
							}

							return options.filter(option => {
								const label =
									getCallerLabel(option).toLowerCase();
								const email = (
									option.email ?? ""
								).toLowerCase();
								return (
									label.includes(query) ||
									email.includes(query)
								);
							});
						}}
						renderInput={params => (
							<TextField
								{...params}
								label="Assigned Callers"
								placeholder="Search by name or email"
								error={!!errors.assignedToCaller}
								helperText={
									errors.assignedToCaller ||
									(loadingCallers
										? "Loading active callers..."
										: "Search and select active callers")
								}
							/>
						)}
					/>
				</Stack>
			</DialogContent>

			<DialogActions>
				<Button onClick={onClose}>Cancel</Button>
				<Button variant="contained" onClick={handleSubmit}>
					{isEditMode ? "Update" : "Create"}
				</Button>
			</DialogActions>
		</Dialog>
	);
}

export default CreateCampaignModal;
