import { useEffect, useRef, useState } from "react";
import {
	Autocomplete,
	Chip,
	Tooltip,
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

import type { Campaign, User, CampaignForm } from "../../types";

type Props = {
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	campaignToEdit?: Campaign | null;
};

const defaultForm: CampaignForm = {
	campaignName: "",
	campaignDescription: "",
	campaignType: "",
	campaignStatus: campaignStatusValues.Active,
	assignedToCaller: [],
	dateOfCertification: "",
};

const getCallerLabel = (
	caller: Pick<User, "_id" | "firstName" | "lastName" | "email">
) => {
	const fullName =
		`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim();
	return fullName || caller.email || caller._id;
};

const getCallerTooltip = (
	caller: Pick<User, "_id" | "firstName" | "lastName" | "email">
) => caller.email || "Email not available";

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
	const [callerSearchTerm, setCallerSearchTerm] = useState("");
	const [debouncedCallerSearchTerm, setDebouncedCallerSearchTerm] =
		useState("");

	const isEditMode = Boolean(campaignToEdit?._id);
	const assignedCallerIdsRef = useRef<string[]>([]);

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
				assignedToCaller: [],
				dateOfCertification:
					campaignToEdit.bootcampCampaignMetaData?.dateOfCertification?.slice(
						0,
						10
					) ?? "",
			});
			setErrors({});

			const fetchAssignedCallers = async () => {
				setLoadingCallers(true);
				try {
					const res = await apiClient.get(
						`/api/campaigns/${campaignToEdit._id}/callers`,
						{ params: { all: "true" } }
					);

					const fetchedCallers: User[] = (res.data.data ?? []).map(
						(
							caller: Pick<
								User,
								| "_id"
								| "firstName"
								| "lastName"
								| "email"
								| "mobile"
								| "countryCode"
							>
						) => ({
							_id: caller._id,
							firstName: caller.firstName ?? "",
							lastName: caller.lastName ?? "",
							email: caller.email ?? "",
							role: roleValues.Caller,
							countryCode: caller.countryCode ?? "",
							mobile: caller.mobile ?? "",
							status: 1,
						})
					);

					setCallers(fetchedCallers);
					assignedCallerIdsRef.current = fetchedCallers.map(
						c => c._id
					);
					setForm(prev => ({
						...prev,
						assignedToCaller: fetchedCallers.map(c => c._id),
					}));
				} catch (error) {
					const message = isAxiosError(error)
						? error.response?.data?.message ||
							error.response?.data?.error ||
							error.message
						: "Failed to load assigned callers";
					showNotification(message, "error");
				} finally {
					setLoadingCallers(false);
				}
			};

			fetchAssignedCallers();
			return;
		}

		setForm(defaultForm);
		setCallers([]);
		setCallerSearchTerm("");
		setDebouncedCallerSearchTerm("");
		setErrors({});
	}, [campaignToEdit, open]);

	useEffect(() => {
		if (!open) {
			return;
		}

		const timeoutId = window.setTimeout(() => {
			setDebouncedCallerSearchTerm(callerSearchTerm.trim());
		}, 300);

		return () => window.clearTimeout(timeoutId);
	}, [callerSearchTerm, open]);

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
						limit: 50,
						search: debouncedCallerSearchTerm,
					},
				});

				const users: User[] = res.data.data ?? [];
				const activeCallers = users.filter(
					user => user.role === roleValues.Caller && user.status === 1
				);

				setCallers(prev => {
					const selectedCallers = prev.filter(caller =>
						assignedCallerIdsRef.current.includes(caller._id)
					);

					return [...selectedCallers, ...activeCallers].filter(
						(caller, index, array) =>
							array.findIndex(item => item._id === caller._id) ===
							index
					);
				});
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
	}, [debouncedCallerSearchTerm, open, showNotification]);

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
		} else if (form.campaignName.length > 100) {
			newErrors.campaignName = "Name cannot exceed 100 characters";
		}

		if (form.campaignDescription.length > 500) {
			newErrors.campaignDescription =
				"Description cannot exceed 500 characters";
		}

		if (!form.campaignType.trim()) {
			newErrors.campaignType = "Campaign type is required";
		}

		if (!form.campaignStatus.trim()) {
			newErrors.campaignStatus = "Campaign status is required";
		}

		if (
			form.campaignType === campaignTypeValues.Bootcamp &&
			!form.dateOfCertification
		) {
			newErrors.dateOfCertification =
				"Date of certification is required for bootcamp";
		}

		setErrors(newErrors);
		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async () => {
		if (!validate()) {
			return;
		}

		try {
			const payload = {
				campaignName: form.campaignName,
				campaignDescription: form.campaignDescription,
				campaignType: form.campaignType,
				campaignStatus: form.campaignStatus,
				assignedToCaller: form.assignedToCaller,
				bootcampCampaignMetaData:
					form.campaignType === campaignTypeValues.Bootcamp
						? {
								dateOfCertification: form.dateOfCertification,
							}
						: undefined,
			};

			if (isEditMode && campaignToEdit?._id) {
				await apiClient.put(
					`/api/campaigns/update-campaign/${campaignToEdit._id}`,
					payload
				);
			} else {
				await apiClient.post("/api/campaigns/create-campaign", payload);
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
						helperText={
							errors.campaignName ||
							`${form.campaignName.length}/100`
						}
						slotProps={{
							htmlInput: { maxLength: 100 },
						}}
						onChange={event =>
							handleChange("campaignName", event.target.value)
						}
					/>

					<TextField
						label="Description (Optional)"
						fullWidth
						multiline
						minRows={3}
						value={form.campaignDescription}
						error={!!errors.campaignDescription}
						helperText={
							errors.campaignDescription ||
							`${form.campaignDescription.length}/500`
						}
						slotProps={{
							htmlInput: { maxLength: 500 },
						}}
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

					{form.campaignType === campaignTypeValues.Bootcamp && (
						<TextField
							label="Date Of Certificate Distribution"
							type="date"
							fullWidth
							required
							value={form.dateOfCertification}
							error={!!errors.dateOfCertification}
							helperText={errors.dateOfCertification}
							onChange={event =>
								handleChange(
									"dateOfCertification",
									event.target.value
								)
							}
							slotProps={{
								inputLabel: {
									shrink: true,
								},
							}}
						/>
					)}

					<Autocomplete
						multiple
						options={callers}
						loading={loadingCallers}
						disableCloseOnSelect
						filterSelectedOptions
						inputValue={callerSearchTerm}
						noOptionsText="No callers found"
						onClose={() => setCallerSearchTerm("")}
						value={callers.filter(caller =>
							form.assignedToCaller.includes(caller._id)
						)}
						onInputChange={(_, value, reason) => {
							if (reason === "input" || reason === "clear") {
								setCallerSearchTerm(value);
							}
						}}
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
						filterOptions={options => options}
						renderOption={(props, option) => {
							return (
								<li {...props} key={option._id}>
									<Tooltip
										title={getCallerTooltip(option)}
										placement="right"
									>
										<span>{getCallerLabel(option)}</span>
									</Tooltip>
								</li>
							);
						}}
						renderTags={(value, getTagProps) =>
							value.map((option, index) => {
								const { key, ...tagProps } = getTagProps({
									index,
								});
								return (
									<Tooltip
										key={key}
										title={getCallerTooltip(option)}
										placement="top"
									>
										<span>
											<Chip
												{...tagProps}
												label={getCallerLabel(option)}
												size="small"
											/>
										</span>
									</Tooltip>
								);
							})
						}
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
