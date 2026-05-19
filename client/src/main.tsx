import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { AuthProvider } from "./contexts/AuthContext";
import { NotificationProvider } from "./contexts/NotificationContext";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { theme } from "./theme";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<BrowserRouter>
			<QueryClientProvider client={queryClient}>
				<NotificationProvider>
					<AuthProvider>
						<ThemeProvider theme={theme}>     
							<CssBaseline />
							<App />
						</ThemeProvider>                  
					</AuthProvider>
				</NotificationProvider>
			</QueryClientProvider>    
		</BrowserRouter>
	 </StrictMode>
);
