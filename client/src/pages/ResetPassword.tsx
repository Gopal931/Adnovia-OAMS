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
import { Visibility, VisibilityOff } from "@mui/icons-material";

import { apiClient } from "../config/axios";
import { useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { useNotification } from "../contexts/NotificationContext";

const ResetPassword: React.FC = () => {
	const { token } = useParams();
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

	const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		if (!allValid) {
			showNotification("Password does not meet requirements", "error");
			return;
		}

		if (password !== confirmPassword) {
			showNotification("Passwords do not match", "error");
			return;
		}

		try {
			setLoading(true);
			const res = await apiClient.post(
				`/api/auth/reset-password/${token}`,
				{ password }
			);

			showNotification(
				res.data.message || "Password reset successful!",
				"success"
			);
			navigate("/login", { replace: true });
		} catch (error: unknown) {
			let msg = "Reset password failed";
			if (isAxiosError(error)) {
				msg = error.response?.data?.message || error.message;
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
			bgcolor="#f5f5f5"
		>
			<Paper
				elevation={4}
				sx={{
					p: 4,
					width: { xs: "90%", sm: 300, md: 360 },
				}}
			>
				<Stack alignItems="center" mb={2}>
					<Box sx={{ display: "flex", alignItems: "center" }}>
						<img
							src="/cq_logo.png"
							alt="Logo"
							style={{ width: 36, height: 36 }}
						/>
						<Typography variant="h5" fontWeight={700} ml={"10px"}>
							CodeQuotient
						</Typography>
					</Box>
				</Stack>

				<form onSubmit={handleSubmit}>
					<Stack spacing={2} mt={2}>
						<TextField
							label="New Password"
							type={showPassword ? "text" : "password"}
							fullWidth
							value={password}
							onChange={e => setPassword(e.target.value)}
							disabled={loading}
							InputProps={{
								endAdornment: password && (
									<InputAdornment position="end">
										<IconButton
											onClick={() =>
												setShowPassword(!showPassword)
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
								),
							}}
							sx={{
								"& .MuiInputBase-root": { height: 40 },
								"& .MuiInputBase-input": {
									padding: "10px 10px",
								},
								"& .MuiInputLabel-root": { top: "-5px" },
							}}
						/>

						<TextField
							label="Confirm Password"
							type={showConfirmPassword ? "text" : "password"}
							fullWidth
							value={confirmPassword}
							onChange={e => setConfirmPassword(e.target.value)}
							disabled={loading}
							InputProps={{
								endAdornment: confirmPassword && (
									<InputAdornment position="end">
										<IconButton
											onClick={() =>
												setShowConfirmPassword(
													!showConfirmPassword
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
								),
							}}
							sx={{
								"& .MuiInputBase-root": { height: 40 },
								"& .MuiInputBase-input": {
									padding: "10px 10px",
								},
								"& .MuiInputLabel-root": { top: "-5px" },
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
													color: "green",
												}}
											/>
										) : (
											<CancelIcon
												sx={{
													fontSize: 16,
													color: "red",
												}}
											/>
										)}
										<Typography
											variant="body2"
											color={rule.valid ? "green" : "red"}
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
							disabled={!allValid || loading}
							startIcon={
								loading ? (
									<CircularProgress size={18} />
								) : undefined
							}
						>
							Reset Password
						</Button>
					</Stack>
				</form>
			</Paper>
		</Box>
	);
};

export default ResetPassword;
