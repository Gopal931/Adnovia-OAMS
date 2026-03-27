import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
	palette: {
		primary: {
			main: "#1976d2",
		},
		background: {
			default: "#f5f5f5",
		},
		success: {
			main: "#2e7d32",
		},
		error: {
			main: "#d32f2f",
		},
	},

	typography: {
		button: {
			// textTransform: "none",
			fontWeight: 400,
		},
	},

	components: {
		MuiTextField: {
			defaultProps: {
				size: "small",
			},
			styleOverrides: {
				root: {
					"& .MuiInputBase-input": {
						padding: "10px 16px",
					},
				},
			},
		},

		MuiInputLabel: {
			styleOverrides: {
				root: {
					fontSize: "100",
					color: "#858383",
				},
			},
		},

		MuiButton: {
			styleOverrides: {
				root: {
					padding: "8px 16px",
					letterSpacing: "0.5px",
					boxShadow: "none",
					"&:hover": {
						boxShadow: "none",
					},
				},
			},
		},
	},
});
