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
	FormHelperText,
} from "@mui/material";

import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/material.css";
import { useNotification } from "../../contexts/NotificationContext";
import apiClient from "../../config/axios";
import { roleValues } from "../../constants";
import { isAxiosError } from "axios";
import type { User, UserForm } from "../../types";

type Props = {
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
	userToEdit?: User | null;
};

interface CountryData {
	name: string;
	dialCode: string;
	countryCode: string;
	format: string;
}

const defaultForm: UserForm = {
	firstName: "",
	lastName: "",
	email: "",
	countryCode: "+91",
	mobile: "",
	role: roleValues.Caller,
};

const CreateUserModal = ({
	open,
	onClose,
	onSuccess,
	userToEdit = null,
}: Props) => {
	const { showNotification } = useNotification();
	const [form, setForm] = useState<UserForm>(defaultForm);

	const [phone, setPhone] = useState("");
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);
	const isEditMode = Boolean(userToEdit?._id);

	useEffect(() => {
		if (!open) return;

		if (userToEdit) {
			setForm({
				firstName: userToEdit.firstName ?? "",
				lastName: userToEdit.lastName ?? "",
				email: userToEdit.email ?? "",
				countryCode: userToEdit.countryCode ?? "+91",
				mobile: userToEdit.mobile ?? "",
				role: userToEdit.role ?? roleValues.Caller,
			});
			setPhone(
				`${(userToEdit.countryCode ?? "+91").replace("+", "")}${userToEdit.mobile ?? ""}`
			);
			setErrors({});
			return;
		}

		setForm(defaultForm);
		setPhone("");
		setErrors({});
	}, [open, userToEdit]);

	const handleChange = (field: string, value: string | number) => {
		setForm(prev => ({
			...prev,
			[field]: value,
		}));

		setErrors(prev => ({
			...prev,
			[field]: "",
		}));
	};

	const handlePhoneChange = (value: string, data: CountryData) => {
		const dialCode = data.dialCode;

		const mobileNumber = value.substring(dialCode.length);

		setPhone(value);

		setForm(prev => ({
			...prev,
			countryCode: `+${dialCode}`,
			mobile: mobileNumber,
		}));

		setErrors(prev => ({
			...prev,
			mobile: "",
		}));
	};

	const validate = () => {
		const newErrors: Record<string, string> = {};

		if (!form.firstName.trim()) {
			newErrors.firstName = "First name is required";
		}

		if (!form.email.trim()) {
			newErrors.email = "Email is required";
		} else if (!/^\S+@\S+\.\S+$/.test(form.email)) {
			newErrors.email = "Invalid email";
		}

		if (!form.mobile) {
			newErrors.mobile = "Mobile number is required";
		}

		setErrors(newErrors);

		return Object.keys(newErrors).length === 0;
	};

	const handleSubmit = async () => {
		if (!validate()) return;
		setIsSubmitting(true);
		try {
			if (isEditMode && userToEdit?._id) {
				await apiClient.put(
					`/api/users/update-user/${userToEdit._id}`,
					form
				);
			} else {
				await apiClient.post("/api/users/create-user", form);
			}

			setForm(defaultForm);
			setPhone("");
			showNotification(
				isEditMode
					? "User updated successfully"
					: "User created successfully",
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
					"failed";
				showNotification(message, "error");
			} else {
				showNotification(
					"Something went wrong. Please try again.",
					"error"
				);
			}
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
			<DialogTitle>
				{isEditMode ? "Edit User" : "Create User"}
			</DialogTitle>

			<DialogContent>
				<Stack spacing={2} mt={1}>
					<TextField
						label="First Name"
						fullWidth
						required
						value={form.firstName}
						error={!!errors.firstName}
						helperText={errors.firstName}
						onChange={e =>
							handleChange("firstName", e.target.value)
						}
					/>

					<TextField
						label="Last Name"
						fullWidth
						value={form.lastName}
						onChange={e => handleChange("lastName", e.target.value)}
					/>

					<TextField
						label="Email"
						type="email"
						fullWidth
						required
						value={form.email}
						error={!!errors.email}
						helperText={errors.email}
						disabled={isEditMode}
						onChange={e => handleChange("email", e.target.value)}
					/>

					<div>
						<PhoneInput
							country={"in"}
							disableDropdown={true}
							countryCodeEditable={false}
							value={phone}
							onChange={handlePhoneChange}
							enableSearch={false}
							inputStyle={{
								width: "100%",
								height: "41px",
							}}
						/>

						{errors.mobile && (
							<FormHelperText error>
								{errors.mobile}
							</FormHelperText>
						)}
					</div>

					<TextField
						select
						label="Role"
						fullWidth
						value={form.role}
						onChange={e =>
							handleChange("role", Number(e.target.value))
						}
					>
						{Object.entries(roleValues)
							.filter(([label]) => label !== "Admin")
							.map(([label, value]) => (
								<MenuItem key={value} value={value}>
									{label}
								</MenuItem>
							))}
					</TextField>
				</Stack>
			</DialogContent>

			<DialogActions>
				<Button onClick={onClose}>Cancel</Button>

				<Button
					variant="contained"
					onClick={handleSubmit}
					disabled={isSubmitting}
				>
					{isSubmitting
						? "Creating..."
						: isEditMode
							? "Update"
							: "Create"}
				</Button>
			</DialogActions>
		</Dialog>
	);
};

export default CreateUserModal;
