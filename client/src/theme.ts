import { createTheme } from "@mui/material/styles";
import type {} from "@mui/x-data-grid/themeAugmentation";

export const theme = createTheme({
	palette: {
		primary: {
			main: "#1976d2",
			light: "#bfdbfe",
		},
		secondary: {
			main: "#de6834",
		},
		success: {
			main: "#2e7d32",
			light: "#bbf7d0",
			dark: "#1b5e20",
			"50": "#f0fdf4",
		},
		error: {
			main: "#e04b4b",
			light: "#fecaca",
			dark: "#b71c1c",
			"50": "#fff5f5",
		},
		warning: {
			main: "#ed6c02",
			dark: "#e65100",
			light: "#fef3c7",
		},
		info: {
			main: "#0288d1",
		},

		background: {
			default: "#f5f5f5",
			paper: "#ffffff",
		},

		text: {
			primary: "#1a1a1a",
			secondary: "#555",
			disabled: "#9e9e9e",
		},

		divider: "#e0e0e0",
	},

	typography: {
		fontFamily: `"Inter", "Roboto", "Helvetica", "Arial", sans-serif`,

		h1: { fontSize: "2.2rem", fontWeight: 600 },
		h2: { fontSize: "1.8rem", fontWeight: 600 },
		h3: { fontSize: "1.6rem", fontWeight: 600 },
		h4: { fontSize: "1.4rem", fontWeight: 600 },
		h5: { fontSize: "1.2rem", fontWeight: 600 },
		h6: { fontSize: "1rem", fontWeight: 600 },

		body1: { fontSize: "0.95rem" },
		body2: { fontSize: "0.85rem" },

		button: {
			fontWeight: 500,
			textTransform: "none",
		},
	},

	shape: {
		borderRadius: 8,
	},

	spacing: 8,

	components: {
		MuiCssBaseline: {
			styleOverrides: {
				body: {
					margin: 0,
					padding: 0,
				},
			},
		},

		MuiButton: {
			defaultProps: {
				disableElevation: true,
			},
			styleOverrides: {
				root: {
					borderRadius: 6,
					padding: "8px 16px",
					letterSpacing: "0.4px",
				},
			},
		},

		MuiTextField: {
			defaultProps: {
				size: "small",
				variant: "outlined",
			},
		},

		MuiOutlinedInput: {
			styleOverrides: {
				root: {
					borderRadius: 6,
				},
				input: {
					padding: "10px 14px",
				},
			},
		},

		MuiInputLabel: {
			styleOverrides: {
				root: {
					fontSize: 14,
					color: "#858383",
				},
			},
		},

		MuiPaper: {
			styleOverrides: {
				root: {
					// borderRadius: 10,
				},
			},
		},

		MuiCard: {
			styleOverrides: {
				root: {
					borderRadius: 10,
					boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
				},
			},
		},

		MuiAppBar: {
			styleOverrides: {
				root: {
					boxShadow: "none",
				},
			},
		},

		MuiTableCell: {
			styleOverrides: {
				root: {
					padding: "10px",
				},
				head: {
					fontWeight: 600,
				},
			},
		},

		MuiChip: {
			styleOverrides: {
				root: {
					borderRadius: 6,
				},
			},
		},
		MuiDataGrid: {
			styleOverrides: {
				root: {
					border: "1px solid #e0e0e0",

					"& .MuiDataGrid-columnHeaders": {
						borderBottom: "1px solid #e0e0e0",
						backgroundColor: "#f9fafb",
					},

					"& .MuiDataGrid-cell": {
						borderBottom: "1px solid #e0e0e0",
					},

					"& .MuiDataGrid-footerContainer": {
						borderTop: "1px solid #e0e0e0",
					},

					"& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within":
						{
							outline: "none",
						},
					"& .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within":
						{
							outline: "none",
						},
				},
				columnHeaderTitle: {
					fontWeight: 600,
					fontSize: 13,
				},
			},
		},
	},
});
