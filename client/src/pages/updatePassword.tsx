import { useState, type FormEvent } from "react";
import {
	Box,
	Paper,
	Stack,
	Typography,
	TextField,
	Button,
	List,
	ListItem,
	CircularProgress,
	IconButton,
	InputAdornment,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";

import { apiClient } from "../config/axios";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { isAxiosError } from "axios";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { useNotification } from "../contexts/NotificationContext";

const UpdatePassword: React.FC = () => {
	const { user, fetchUser } = useAuth();
	const navigate = useNavigate();
	const { showNotification } = useNotification();

	const [password, setPassword] = useState<string>("");
	const [confirmPassword, setConfirmPassword] = useState<string>("");
	const [loading, setLoading] = useState<boolean>(false);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);

	const validations = {
		length: password.length >= 8,
		upper: /[A-Z]/.test(password),
		lower: /[a-z]/.test(password),
		number: /[0-9]/.test(password),
		lengthMax: password.length <= 32,
		special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
	};

	const allValid = Object.values(validations).every(Boolean);
	const canSubmit = allValid && confirmPassword.length > 0;

	const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		if (!allValid) {
			showNotification(
				"Password does not meet all requirements",
				"error"
			);
			return;
		}

		if (password !== confirmPassword) {
			showNotification("Passwords do not match", "error");
			return;
		}

		try {
			setLoading(true);

			const res = await apiClient.post(
				"/api/auth/update-password",
				{ password },
				{ withCredentials: true }
			);

			showNotification(
				res.data.message || "Password reset successful!",
				"success"
			);

			const refreshedUser = await fetchUser();

			if (refreshedUser?.isSetPassword === false) {
				navigate("/update-password", { replace: true });
			} else {
				navigate("/dashboard", { replace: true });
			}
		} catch (error: unknown) {
			let msg = "Reset password failed";

			if (isAxiosError(error)) {
				if (error.response?.data?.message) {
					msg = error.response.data.message;
				} else if (error.message) {
					msg += `: ${error.message}`;
				}
			} else if (error instanceof Error) {
				msg += `: ${error.message}`;
			}

			showNotification(msg, "error");
		} finally {
			setLoading(false);
		}
	};

	return (
		<Box
			display="flex"
			justifyContent="center"
			alignItems="center"
			minHeight="100vh"
			bgcolor="background.default"
		>
			<Paper
				elevation={3}
				sx={{
					p: 6,
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
					width: { xs: "90%", sm: 400, md: 410 },
					height: { xs: "80%", sm: 450, md: 500 },
					borderRadius: 2,
				}}
			>
				<Stack alignItems="center" mb={2}>
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
						}}
					>
						<img
							src="/cq_logo.png"
							alt="SM"
							style={{ width: 36, height: 36 }}
						/>
						<Typography
							variant="h5"
							fontWeight={700}
							ml={"10px"}
							sx={{
								whiteSpace: "nowrap",
								overflow: "hidden",
								width: "100%",
								transition:
									"opacity 0.2s ease, width 0.3s ease",
							}}
						>
							CodeQuotient
						</Typography>
					</Box>
				</Stack>

				<form onSubmit={handleSubmit}>
					<Stack spacing={2} mt={2}>
						<TextField
							label="Set a New Password"
							type={showPassword ? "text" : "password"}
							fullWidth
							value={password}
							onChange={e => setPassword(e.target.value)}
							disabled={loading}
							slotProps={{
								input: {
									endAdornment: password ? (
										<InputAdornment position="end">
											<IconButton
												onClick={() =>
													setShowPassword(
														prev => !prev
													)
												}
												edge="end"
												size="small"
											>
												{showPassword ? (
													<VisibilityOff fontSize="small" />
												) : (
													<Visibility fontSize="small" />
												)}
											</IconButton>
										</InputAdornment>
									) : null,
								},
							}}
						/>

						<TextField
							label="Confirm New Password"
							type={showConfirmPassword ? "text" : "password"}
							fullWidth
							value={confirmPassword}
							onChange={e => setConfirmPassword(e.target.value)}
							disabled={loading}
							slotProps={{
								input: {
									endAdornment: confirmPassword ? (
										<InputAdornment position="end">
											<IconButton
												onClick={() =>
													setShowConfirmPassword(
														prev => !prev
													)
												}
												edge="end"
												size="small"
											>
												{showConfirmPassword ? (
													<VisibilityOff fontSize="small" />
												) : (
													<Visibility fontSize="small" />
												)}
											</IconButton>
										</InputAdornment>
									) : null,
								},
							}}
						/>

						<Typography variant="body2" mt={1}>
							Your selected password must fulfill the following
							checks:
						</Typography>

						<List dense>
							{[
								{
									label: "Minimum 8 characters",
									valid: validations.length,
								},
								{
									label: "At least one uppercase letter",
									valid: validations.upper,
								},
								{
									label: "At least one lowercase letter",
									valid: validations.lower,
								},
								{
									label: "At least one number",
									valid: validations.number,
								},
								{
									label: "At least one special character",
									valid: validations.special,
								},
								{
									label: "Maximum 32 characters",
									valid: validations.lengthMax,
								},
							].map((rule, i) => (
								<ListItem key={i} sx={{ py: 0 }}>
									<Box
										display="flex"
										alignItems="center"
										gap={1}
									>
										{rule.valid ? (
											<CheckCircleIcon
												sx={{
													fontSize: 16,
													color: "success.main",
												}}
											/>
										) : (
											<CancelIcon
												sx={{
													fontSize: 16,
													color: "error.main",
												}}
											/>
										)}

										<Typography
											variant="body2"
											color={
												rule.valid
													? "success.main"
													: "error.main"
											}
										>
											{rule.label}
										</Typography>
									</Box>
								</ListItem>
							))}
						</List>

						<Button
							type="submit"
							variant="contained"
							fullWidth
							disabled={!canSubmit || loading}
							startIcon={
								loading ? (
									<CircularProgress size={18} />
								) : undefined
							}
						>
							Confirm Password
						</Button>

						{user &&
							(user.isSetPassword !== false || undefined) && (
								<Typography
									onClick={() => navigate(-1)}
									sx={{
										color: "primary.main",
										textDecoration: "underline",
										cursor: "pointer",
										textAlign: "center",
										mt: 1,
									}}
								>
									Go Back
								</Typography>
							)}
					</Stack>
				</form>
			</Paper>
		</Box>
	);
};

export default UpdatePassword;
