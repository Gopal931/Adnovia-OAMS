import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import {
	Box,
	Drawer,
	List,
	ListItemButton,
	ListItemIcon,
	ListItemText,
	Avatar,
	Typography,
	Divider,
	IconButton,
	useMediaQuery,
	useTheme,
	Menu,
	MenuItem,
	Tooltip,
} from "@mui/material";

import {
	DashboardOutlined,
	MoreVert,
	PeopleAltOutlined,
	Logout,
	DescriptionOutlined,
	PlaceOutlined,
	CampaignOutlined,
	PersonSearchOutlined,
	AssignmentOutlined,
	PendingActionsOutlined,
	HistoryOutlined,
} from "@mui/icons-material";
import MenuIcon from "@mui/icons-material/Menu";
import apiClient from "../config/axios";
import { useNotification } from "../contexts/NotificationContext";

import { useAuth } from "../contexts/AuthContext";
import { getAccess } from "./accessRules";

const drawerWidth = 260;
const collapsedWidth = 80;

type Props = {
	children: ReactNode;
};

function getNavItems(access: ReturnType<typeof getAccess>) {
	// Admin — image 1
	if (access.isAdmin) {
		return [
			{ label: "Dashboard", icon: DashboardOutlined, path: "/dashboard" },
			{ label: "Users", icon: PeopleAltOutlined, path: "/users" },
			{ label: "Campaigns", icon: CampaignOutlined, path: "/campaigns" },
			{
				label: "Outreach Assignments",
				icon: AssignmentOutlined,
				path: "/outreach-assignment",
			},
			// {
			// 	label: "Visit Reports",
			// 	icon: DescriptionOutlined,
			// 	path: "/visit-reports",
			// },
			// {
			// 	label: "Flex / AA Management",
			// 	icon: ManageAccountsOutlined,
			// 	path: "/flex-management",
			// },
			{ label: "Leads", icon: PersonSearchOutlined, path: "/all-leads" },
			{ label: "Reports", icon: DescriptionOutlined, path: "/reports" },
		];
	}

	const items = [];

	items.push({
		label: "Dashboard",
		icon: DashboardOutlined,
		path: "/dashboard",
	});

	// OE items — image 2
	if (access.isOE) {
		items.push(
			{ label: "My Visits", icon: PlaceOutlined, path: "/my-visits" },
			{
				label: "My Assignments",
				icon: AssignmentOutlined,
				path: "/my-assignments",
			}
		);
	}

	if (access.isReviewer) {
		items.push(
			{
				label: "Pending Reviews",
				icon: PendingActionsOutlined,
				path: "/pending-reviews",
			},
			{
				label: "Approved History",
				icon: HistoryOutlined,
				path: "/approved-history",
			}
		);
	}

	// Caller items — image 4
	if (access.isCaller) {
		items.push({
			label: "Campaigns",
			icon: CampaignOutlined,
			path: "/campaigns",
		});
	}

	return items;
}

export default function DashboardLayout({ children }: Props) {
	const { user } = useAuth();
	const location = useLocation();
	const { showNotification } = useNotification();
	const access = getAccess(user!);
	const navItems = getNavItems(access);

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down("md"));
	const menuOpen = Boolean(anchorEl);

	const [mobileOpen, setMobileOpen] = useState(false);
	const [desktopOpen, setDesktopOpen] = useState(true);

	const open = isMobile ? mobileOpen : desktopOpen;

	const toggleDrawer = () => {
		if (isMobile) setMobileOpen(prev => !prev);
		else setDesktopOpen(prev => !prev);
	};

	const currentPage =
		location.pathname.includes("/campaign-activity") ||
		location.pathname.includes("/lead-activity") ||
		location.pathname.includes("/timeline")
			? "Activity"
			: location.pathname.startsWith("/campaign/")
				? "Leads"
				: navItems.find(n => n.path === location.pathname)?.label ||
					"Dashboard";

	const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
		setAnchorEl(event.currentTarget);
	};

	const handleMenuClose = () => {
		setAnchorEl(null);
	};
	const handleLogout = async () => {
		try {
			await apiClient.post("/api/auth/logout");
			showNotification("Logged out successfully", "success");
			window.location.href = "/login";
		} catch (err) {
			console.error(err);
		}
	};

	return (
		<Box sx={{ display: "flex", height: "100vh" }}>
			<Drawer
				variant={isMobile ? "temporary" : "permanent"}
				open={open}
				onClose={toggleDrawer}
				sx={{
					width: open ? drawerWidth : collapsedWidth,
					flexShrink: 0,
					"& .MuiDrawer-paper": {
						width: open ? drawerWidth : collapsedWidth,
						transition: "width 0.3s",
						overflowX: "hidden",
					},
				}}
			>
				<Box
					sx={{
						display: "flex",
						flexDirection: "column",
						height: "100%",
						p: 1,
					}}
				>
					{/* LOGO */}
					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: "36px 1fr",
							alignItems: "center",
							minHeight: 64,
							px: 1.5,
							my: 1,
							columnGap: 1.25,
						}}
					>
						<Box
							sx={{
								width: 36,
								height: 36,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								borderRadius: 2,
								cursor: "pointer",
								transition: "background-color 0.2s",
							}}
						>
							<Link to="/">
								<img
									src="/cq_logo.png"
									alt="Cq"
									style={{ width: 34, height: 34 }}
								/>
							</Link>
						</Box>

						<Typography
							variant="h5"
							fontWeight={700}
							sx={{
								whiteSpace: "nowrap",
								overflow: "hidden",
								width: open ? "100%" : 0,
								opacity: open ? 1 : 0,
								transition:
									"opacity 0.2s ease, width 0.3s ease",
							}}
						>
							CodeQuotient
						</Typography>
					</Box>

					{/* NAVIGATION */}
					<List sx={{ flexGrow: 1 }}>
						{navItems.map(item => {
							const Icon = item.icon;

							return (
								<ListItemButton
									key={item.path}
									component={Link}
									to={item.path}
									selected={location.pathname === item.path}
									onClick={() => {
										if (isMobile) setMobileOpen(false);
									}}
									sx={{
										minHeight: 48,
										px: 1.5,
										mb: 0.5,
										// borderRadius: 2,
										display: "grid",
										gridTemplateColumns: "36px 1fr",
										alignItems: "center",
										columnGap: 1.5,
									}}
								>
									<ListItemIcon
										sx={{
											minWidth: 36,
											width: 36,
											justifyContent: "center",
										}}
									>
										<Icon
											sx={{
												height: "20px",
												width: "20px",
											}}
										/>
									</ListItemIcon>

									<ListItemText
										primary={item.label}
										sx={{
											whiteSpace: "nowrap",
											overflow: "hidden",
											width: open ? "100%" : 0,
											opacity: open ? 1 : 0,
											transition:
												"opacity 0.2s ease, width 0.3s ease",
										}}
									/>
								</ListItemButton>
							);
						})}
					</List>

					<Divider />

					{/* USER PROFILE */}
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
							gap: 1,
							p: 1,
						}}
					>
						<Avatar>{user?.firstName?.[0]}</Avatar>

						{open && (
							<>
								<Box sx={{ flexGrow: 1, minWidth: 0 }}>
									<Typography
										fontSize={14}
										fontWeight={600}
										noWrap
									>
										{user?.firstName} {user?.secondName}
									</Typography>
									<Tooltip
										title={user?.email}
										placement="top"
										arrow
									>
										<Typography
											fontSize={12}
											color="text.secondary"
											noWrap
										>
											{user?.email}
										</Typography>
									</Tooltip>
								</Box>

								<IconButton
									size="small"
									onClick={handleMenuOpen}
									sx={{
										flexShrink: 0,
										p: 0.5,
										cursor: "pointer",
									}}
								>
									<MoreVert />
								</IconButton>
							</>
						)}
					</Box>
				</Box>
			</Drawer>

			<Box
				sx={{
					flexGrow: 1,
					maxHeight: "100vh",
					width: "100%",
					overflow: "hidden",
					display: "flex",
					flexDirection: "column",
				}}
			>
				<Box
					sx={{
						height: { xs: 56, sm: 64 },
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						borderBottom: "1px solid #eee",
						px: 2,
						py: 5,
						position: "sticky",
						top: 0,
						zIndex: 100,
						bgcolor: "background.paper",
					}}
				>
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
						}}
					>
						<IconButton
							onClick={toggleDrawer}
							sx={{
								fontSize: { xs: 20, sm: 24, md: 28 },
							}}
						>
							<MenuIcon
								sx={{ fontSize: { xs: 20, sm: 24, md: 28 } }}
							/>
						</IconButton>

						<Typography
							sx={{
								fontWeight: 600,
								fontSize: {
									xs: "18px",
									sm: "20px",
									md: "22px",
									lg: "24px",
								},
							}}
						>
							{currentPage}
						</Typography>
					</Box>
				</Box>

				<Box
					sx={{
						p: 2,
						flex: 1,
						overflow: "auto",
						minHeight: 0,
						display: "flex",
						flexDirection: "column",
					}}
				>
					{children}
				</Box>
			</Box>
			<Menu
				anchorEl={anchorEl}
				open={menuOpen}
				onClose={handleMenuClose}
				anchorOrigin={{
					vertical: "top",
					horizontal: "right",
				}}
				transformOrigin={{
					vertical: "top",
					horizontal: "right",
				}}
			>
				{/* <Box sx={{ px: 2, py: 1 }}>
					<Typography fontWeight={600}>
						{user?.firstName} {user?.secondName}
					</Typography>
					<Typography fontSize={13} color="text.secondary">
						{user?.email}
					</Typography>
				</Box> */}

				{/* <Divider /> */}

				<MenuItem
					onClick={() => {
						handleMenuClose();
						handleLogout();
					}}
					sx={{ fontSize: 13, gap: 1, px: 3 }}
				>
					<Logout fontSize="small" />
					Log out
				</MenuItem>
			</Menu>
		</Box>
	);
}
