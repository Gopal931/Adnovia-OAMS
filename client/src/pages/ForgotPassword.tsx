import { useState, useRef } from "react";
import {
	Box,
	Paper,
	Stack,
	TextField,
	Button,
	Typography,
} from "@mui/material";
import { useNotification } from "../contexts/NotificationContext";
import validator from "validator";
import { theme } from "../theme";
import { isAxiosError } from "axios";
import { useNavigate } from "react-router-dom";
import apiClient from "../config/axios";
import ReCAPTCHA from "react-google-recaptcha";

export default function ForgotPassword() {
	const [email, setEmail] = useState("");
	const [loading, setLoading] = useState(false);
	const [captchaToken, setCaptchaToken] = useState<string | null>(null);
	const captchaRef = useRef<ReCAPTCHA | null>(null);

	const { showNotification } = useNotification();
	const navigate = useNavigate();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!email.trim()) {
			showNotification("Email is required", "error");
			return;
		}

		if (!validator.isEmail(email)) {
			showNotification("Enter a valid email", "error");
			return;
		}

		if (!captchaToken) {
			showNotification("Please verify the captcha", "error");
			return;
		}

		setLoading(true);

		try {
			const response = await apiClient.post("/api/auth/forgot-password", {
				email: email.trim().toLowerCase(),
				captchaToken,
			});
			showNotification(response.data.message, "success");
			navigate("/login");
		} catch (error) {
			let message = "Failed to send reset link";
			if (isAxiosError(error)) {
				message = error.response?.data?.message || error.message;
			}
			showNotification(message, "error");
		} finally {
			setLoading(false);
			captchaRef.current?.reset();
			setCaptchaToken(null);
		}
	};

	return (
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
				sx={{
					p: 6,
					width: { xs: "90%", sm: 400, md: 450 },
					height: { xs: "auto", sm: 450, md: 550 },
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
						alt="Logo"
						sx={{ width: 250, height: 40 }}
					/>

					<Typography variant="h5" fontWeight={600} pb={2}>
						Forgot Password
					</Typography>
				</Stack>

				<Box component="form" onSubmit={handleSubmit} width="100%">
					<Stack spacing={2} mt={2}>
						<TextField
							label="Email"
							type="email"
							placeholder="your@email.com"
							fullWidth
							required
							value={email}
							disabled={loading}
							onChange={e => setEmail(e.target.value)}
							InputLabelProps={{
								style: { fontSize: "18px" },
							}}
							sx={{ mb: 1 }}
						/>

						<Box display="flex" justifyContent="center" py={1}>
							<ReCAPTCHA
								ref={captchaRef}
								sitekey={
									import.meta.env.VITE_RECAPTCHA_SITE_KEY
								}
								onChange={token => setCaptchaToken(token)}
								onExpired={() => setCaptchaToken(null)}
							/>
						</Box>

						<Button
							type="submit"
							variant="contained"
							fullWidth
							disabled={loading}
						>
							{loading ? "SENDING..." : "SEND RESET LINK"}
						</Button>

						<Button
							type="button"
							variant="text"
							fullWidth
							onClick={() => navigate("/login")}
						>
							Go back to Login
						</Button>
					</Stack>
				</Box>
			</Paper>
		</Box>
	);
}
