import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";

import {
	Box,
	Paper,
	Stack,
	TextField,
	Button,
	Typography,
	IconButton,
	InputAdornment,
} from "@mui/material";

import { Visibility, VisibilityOff } from "@mui/icons-material";
import { isAxiosError } from "axios";
import validator from "validator";

export default function Login() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [loading, setLoading] = useState(false);
	const [emailError, setEmailError] = useState("");
	const [showPassword, setShowPassword] = useState(false);

	const { login } = useAuth();
	const { showNotification } = useNotification();

	const validateEmail = (email: string): boolean => {
		const trimmedEmail = email.trim();

		if (!trimmedEmail) {
			setEmailError("Email is required");
			return false;
		}

		if (!validator.isEmail(trimmedEmail)) {
			setEmailError("Please enter a valid email address");
			return false;
		}

		setEmailError("");
		return true;
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		if (!validateEmail(email)) return;

		if (!password) {
			showNotification("Password is required", "error");
			return;
		}

		setLoading(true);

		try {
			localStorage.removeItem("loggedOut");
			localStorage.removeItem("timeStamp");

			await login(email.trim().toLowerCase(), password);

			showNotification("You've successfully logged in.", "success");
		} catch (error) {
			if (isAxiosError(error)) {
				const message =
					error.response?.data?.message ||
					error.response?.data?.error ||
					error.message ||
					"Login failed";
				showNotification(message, "error");
			} else {
				showNotification(
					"Something went wrong. Please try again.",
					"error"
				);
			}
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		setTimeout(() => {
			const timeStamp = localStorage.getItem("timeStamp");

			if (timeStamp) {
				const timeDiff = Date.now() - Number(timeStamp);

				if (timeDiff >= 10000) {
					localStorage.removeItem("loggedOut");
					localStorage.removeItem("timeStamp");
				}
			}

			const loggedOut = localStorage.getItem("loggedOut");

			if (loggedOut) {
				showNotification(
					"Your session has expired. Please log in again.",
					"error"
				);

				localStorage.removeItem("loggedOut");
				localStorage.removeItem("timeStamp");
			}
		}, 100);
	}, [showNotification]);

	return (
		<>
			<Box
				sx={{
					minHeight: "100vh",
					bgcolor: "background.default",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<Paper
					elevation={3}
					sx={{
						p: 6,
						width: { xs: "90%", sm: 400, md: 410 },
						height: { xs: "80%", sm: 450, md: 500 },
						borderRadius: 2,
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
					}}
				>
					<Stack alignItems="center" spacing={4}>
						<Box
							component="img"
							src="/cq_logo_primary.png"
							alt="SM"
							sx={{ width: 250, height: 40 }}
						/>

						<Typography variant="h5" fontWeight={600} pb={2}>
							Log into your account
						</Typography>
					</Stack>

					<Box component="form" onSubmit={handleSubmit}>
						<Stack spacing={2} mt={2}>
							<TextField
								label="Email"
								placeholder="your@email.com"
								required
								fullWidth
								value={email}
								onChange={e => {
									setEmail(e.target.value);
									if (emailError)
										validateEmail(e.target.value);
								}}
								error={Boolean(emailError)}
								helperText={emailError}
								disabled={loading}
							/>

							<Stack spacing={2}>
								<TextField
									label="Password"
									type={showPassword ? "text" : "password"}
									placeholder="Your password"
									required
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
								<Link
									to="/forgot-password"
									style={{
										textDecoration: "none",
										color: "inherit",
									}}
								>
									<Typography
										variant="body2"
										align="right"
										sx={{ color: "primary.main" }}
									>
										Forgot your password?
									</Typography>
								</Link>
							</Stack>

							<Button
								type="submit"
								variant="contained"
								fullWidth
								disabled={loading}
							>
								{loading ? "Logging in..." : "Login"}
							</Button>
						</Stack>
					</Box>
				</Paper>
			</Box>
		</>
	);
}
