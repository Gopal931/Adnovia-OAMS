import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

import {
	Box,
	Paper,
	Stack,
	TextField,
	Button,
	Typography,
	Snackbar,
	Alert,
	IconButton,
	InputAdornment,
} from "@mui/material";

import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { isAxiosError } from "axios";
import validator from "validator";
import { theme } from "../theme";

export default function Login() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [loading, setLoading] = useState(false);
	const [emailError, setEmailError] = useState("");
	const [showPassword, setShowPassword] = useState(false);

	const { login } = useAuth();

	const [alert, setAlert] = useState({
		open: false,
		message: "",
		severity: "success" as "success" | "error" | "warning" | "info",
	});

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
			setAlert({
				open: true,
				message: "Password is required",
				severity: "error",
			});
			return;
		}

		setLoading(true);

		try {
			localStorage.removeItem("loggedOut");
			localStorage.removeItem("timeStamp");

			await login(email.trim().toLowerCase(), password);

			setAlert({
				open: true,
				message: "You've successfully logged in.",
				severity: "success",
			});
		} catch (error) {
			if (isAxiosError(error)) {
				setAlert({
					open: true,
					message: "Server error. Please try again.",
					severity: "error",
				});
			} else {
				setAlert({
					open: true,
					message: "Something went wrong. Please try again.",
					severity: "error",
				});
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
				setAlert({
					open: true,
					message: "Your session has expired. Please log in again.",
					severity: "error",
				});

				localStorage.removeItem("loggedOut");
				localStorage.removeItem("timeStamp");
			}
		}, 100);
	}, []);

	return (
		<>
			<Box
				sx={{
					minHeight: "100vh",
					bgcolor: theme.palette.background.default,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<Paper
					elevation={3}
					style={{
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						// backgroundColor: "red",
					}}
					sx={{
						p: 6,
						width: { xs: "90%", sm: 400, md: 450 },
						height: { xs: "80%", sm: 450, md: 550 },
						borderRadius: 2,
					}}
				>
					<Stack alignItems="center" spacing={4}>
						<Box
							component="img"
							src="/cq_logo_primary.png"
							alt="SM"
							sx={{ width: 250, height: 40 }}
						/>

						<Typography variant="h5" fontWeight={600} pb={5}>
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
								InputLabelProps={{
									style: { fontSize: "18px" },
								}}
							/>

							<Stack spacing={1}>
								<TextField
									label="Password"
									type={showPassword ? "text" : "password"}
									placeholder="Your password"
									required
									fullWidth
									value={password}
									onChange={e => setPassword(e.target.value)}
									disabled={loading}
									InputLabelProps={{
										style: { fontSize: "18px" },
									}}
									InputProps={{
										endAdornment: password && (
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
										),
									}}
								/>
								<Typography
									variant="body2"
									align="right"
									sx={{ color: "text.secondary" }}
								>
									<Link
										to="/forgot-password"
										style={{
											textDecoration: "none",
											color: theme.palette.primary.main,
										}}
									>
										Forgot your password?
									</Link>
								</Typography>
							</Stack>

							<Button
								type="submit"
								variant="contained"
								fullWidth
								disabled={loading}
							>
								{loading ? "Logging in..." : "Log in"}
							</Button>
						</Stack>
					</Box>
				</Paper>
			</Box>

			{/* Snackbar Alert */}

			<Snackbar
				open={alert.open}
				autoHideDuration={4000}
				onClose={() => setAlert({ ...alert, open: false })}
				anchorOrigin={{ vertical: "top", horizontal: "right" }}
			>
				<Alert
					icon={
						alert.severity === "success" ? (
							<CheckCircleIcon />
						) : (
							<ErrorIcon />
						)
					}
					severity={alert.severity}
					variant="filled"
				>
					{alert.message}
				</Alert>
			</Snackbar>
		</>
	);
}
