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
	Alert,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import { Visibility, VisibilityOff } from "@mui/icons-material";

import { apiClient } from "../config/axios";
import { useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { useNotification } from "../contexts/NotificationContext";
import { useEffect } from "react";

type TokenStatus = "validating" | "valid" | "used" | "expired" | "invalid";

const ResetPassword: React.FC = () => {
	const { token } = useParams();
	const navigate = useNavigate();
	const { showNotification } = useNotification();

	const [password, setPassword] = useState<string>("");
	const [confirmPassword, setConfirmPassword] = useState<string>("");
	const [loading, setLoading] = useState<boolean>(false);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [tokenStatus, setTokenStatus] = useState<TokenStatus>("validating");
	const [tokenError, setTokenError] = useState<string>("");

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

	useEffect(() => {
		const validateToken = async () => {
			try {
				await apiClient.get(`/api/auth/validate-reset-token/${token}`);
				setTokenStatus("valid");
			} catch (error: unknown) {
				if (isAxiosError(error)) {
					const msg: string =
						error.response?.data?.message?.toLowerCase() || "";

					if (msg.includes("already used")) {
						setTokenStatus("used");
						setTokenError(error.response?.data?.message);
					} else if (msg.includes("expired")) {
						setTokenStatus("expired");
						setTokenError(error.response?.data?.message);
					} else {
						setTokenStatus("invalid");
						setTokenError(
							error.response?.data?.message ||
								"Invalid reset link"
						);
					}
				} else {
					setTokenStatus("invalid");
					setTokenError("Invalid reset link");
				}
			}
		};

		if (token) {
			validateToken();
		} else {
			setTokenStatus("invalid");
			setTokenError("No reset token found");
		}
	}, [token]);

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

	const LogoBlock = (
		<Stack alignItems="center" spacing={4} mb={2}>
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
	);

	if (tokenStatus === "validating") {
		return (
			<Box
				display="flex"
				justifyContent="center"
				alignItems="center"
				minHeight="100vh"
				bgcolor="background.default"
			>
				<CircularProgress />
			</Box>
		);
	}

	if (tokenStatus !== "valid") {
		const isUsed = tokenStatus === "used";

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
						width: { xs: "90%", sm: 400, md: 450 },
						borderRadius: 2,
					}}
				>
					{LogoBlock}
					<Stack spacing={2} mt={1}>
						<Alert severity={isUsed ? "warning" : "error"}>
							{tokenError}
						</Alert>
						<Button
							variant="contained"
							fullWidth
							onClick={() =>
								navigate("/forgot-password", { replace: true })
							}
						>
							Request New Reset Link
						</Button>
						<Button
							variant="text"
							fullWidth
							onClick={() =>
								navigate("/login", { replace: true })
							}
						>
							Back to Login
						</Button>
					</Stack>
				</Paper>
			</Box>
		);
	}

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
					width: { xs: "90%", sm: 400, md: 410 },
					borderRadius: 2,
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
				}}
			>
				{LogoBlock}
				<form onSubmit={handleSubmit}>
					<Stack spacing={2} mt={2}>
						<TextField
							label="New Password"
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
							label="Confirm Password"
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
							Reset Password
						</Button>
					</Stack>
				</form>
			</Paper>
		</Box>
	);
};

export default ResetPassword;
