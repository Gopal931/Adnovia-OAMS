import type { ReactNode } from "react";
import {
	Drawer,
	Box,
	Typography,
	List,
	ListItemButton,
	ListItemIcon,
	ListItemText,
	Avatar,
	IconButton,
	Divider,
} from "@mui/material";

import { Dashboard, Description, VpnKey, MoreVert } from "@mui/icons-material";

const drawerWidth = 260;

type Props = {
	children: ReactNode;
};

export default function DashboardSidebar({ children }: Props) {
	return (
		<Box sx={{ display: "flex" }}>
			{/* Sidebar */}
			<Drawer
				variant="permanent"
				sx={{
					width: drawerWidth,
					flexShrink: 0,
					"& .MuiDrawer-paper": {
						width: drawerWidth,
						boxSizing: "border-box",
					},
				}}
			>
				<Box
					sx={{
						height: "100%",
						display: "flex",
						flexDirection: "column",
						p: 2,
					}}
				>
					{/* Logo */}
					<Typography variant="h6" fontWeight={600}>
						CodeQuotient
					</Typography>

					{/* Navigation */}
					<List sx={{ mt: 3, flexGrow: 1 }}>
						<ListItemButton>
							<ListItemIcon>
								<Dashboard />
							</ListItemIcon>
							<ListItemText primary="Dashboard" />
						</ListItemButton>

						<ListItemButton>
							<ListItemIcon>
								<Description />
							</ListItemIcon>
							<ListItemText primary="Interviews" />
						</ListItemButton>

						<ListItemButton>
							<ListItemIcon>
								<VpnKey />
							</ListItemIcon>
							<ListItemText primary="API Tokens" />
						</ListItemButton>
					</List>

					<Divider />

					{/* Profile */}
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
							gap: 1,
							mt: 2,
						}}
					>
						<Avatar>AK</Avatar>

						<Box sx={{ flexGrow: 1 }}>
							<Typography fontSize={14} fontWeight={600}>
								Anuj Katoch
							</Typography>

							<Typography fontSize={12} color="text.secondary">
								anuj.katoch@codequotient
							</Typography>
						</Box>

						<IconButton size="small">
							<MoreVert />
						</IconButton>
					</Box>
				</Box>
			</Drawer>

			{/* Page Content */}
			<Box
				component="main"
				sx={{
					flexGrow: 1,
					p: 3,
				}}
			>
				{children}
			</Box>
		</Box>
	);
}
