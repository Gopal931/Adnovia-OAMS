import { useState } from "react";
import {
	Box,
	Typography,
	Card,
	CardContent,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Chip,
	LinearProgress,
	Link as MuiLink,
	Grid,
	Button,
	Menu,
	MenuItem,
} from "@mui/material";
import PeopleIcon from "@mui/icons-material/People";
import PhoneIcon from "@mui/icons-material/Phone";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import PersonAddOutlined from "@mui/icons-material/PersonAddOutlined";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import StatCard from "../StatCard/index";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { getAccess } from "../../layout/accessRules";
import CreateUserModal from "../../component/Modals/userCreateModal";

const recentLeads = [
	{
		id: "S001",
		name: "Rahul Sharma",
		school: "DPS Noida",
		class: "12th",
		status: "New",
		source: "School",
	},
	{
		id: "S002",
		name: "Priya Gupta",
		school: "St. Mary's",
		class: "11th",
		status: "Contacted",
		source: "TTN",
	},
	{
		id: "S003",
		name: "Amit Kumar",
		school: "Ryan International",
		class: "12th",
		status: "Interested",
		source: "BTL",
	},
	{
		id: "S004",
		name: "Sneha Patel",
		school: "Kendriya Vidyalaya",
		class: "11th",
		status: "Converted",
		source: "School",
	},
	{
		id: "S005",
		name: "Vikash Singh",
		school: "DAV Public School",
		class: "12th",
		status: "Not Interested",
		source: "Data Handover",
	},
];

const statusChipColor: Record<
	string,
	"info" | "warning" | "success" | "error" | "primary"
> = {
	New: "info",
	Contacted: "warning",
	Interested: "success",
	"Not Interested": "error",
	Converted: "primary",
};

const activeCampaigns = [
	{
		name: "Bootcamp Calling – March 15",
		type: "Bootcamp",
		leads: 120,
		connected: 78,
	},
	{
		name: "Admission Calling – March 10",
		type: "Admission",
		leads: 200,
		connected: 145,
	},
];

const AdminDashboard = () => {
	const { user } = useAuth();
	const navigate = useNavigate();
	const access = getAccess(user!);
	const [actionAnchor, setActionAnchor] = useState<null | HTMLElement>(null);
	const actionOpen = Boolean(actionAnchor);
	const [openCreateUser, setOpenCreateUser] = useState(false);

	const handleOpenCreateUser = () => setOpenCreateUser(true);
	const handleCloseCreateUser = () => setOpenCreateUser(false);

	const handleActionOpen = (event: React.MouseEvent<HTMLElement>) => {
		setActionAnchor(event.currentTarget);
	};

	const handleActionClose = () => {
		setActionAnchor(null);
	};

	const handleCreateUser = () => {
		handleActionClose();
		handleOpenCreateUser();
	};

	const handleCreateCampaign = () => {
		handleActionClose();
		navigate("/campaigns/create");
	};

	return (
		<Box sx={{ p: 1 }}>
			{access.isAdmin && (
				<Box
					sx={{
						display: "flex",
						justifyContent: "space-between",
						mb: 4,
					}}
				>
					<Typography
						variant="body2"
						color="text.secondary"
						// sx={{ mb: 3 }}
					>
						Welcome back! Here&apos;s your dashboard overview.
					</Typography>
					<Button
						variant="contained"
						endIcon={<KeyboardArrowDown />}
						onClick={handleActionOpen}
					>
						Action
					</Button>
				</Box>
			)}

			{/* Stats */}
			<Grid container spacing={2} sx={{ mb: 3 }}>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Total Leads"
						value="1,248"
						icon={PeopleIcon}
						trend="+12% this week"
						trendUp
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Active Campaigns"
						value="4"
						trend="+10 this week"
						trendUp
						icon={PhoneIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Conversion Rate"
						value="18.5%"
						icon={TrendingUpIcon}
						trend="+2.3%"
						trendUp
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Admitted"
						value="231"
						icon={HowToRegIcon}
						trend="+8 today"
						trendUp
					/>
				</Grid>
			</Grid>

			{/* Quick Stats */}
			<Grid container spacing={2} sx={{ mb: 3 }}>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Hot Leads"
						value="42"
						icon={TrendingUpIcon}
						borderColor="hsl(0, 84%, 60%)"
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Warm Leads"
						value="87"
						icon={CalendarTodayIcon}
						borderColor="hsl(38, 92%, 50%)"
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<StatCard
						title="Cold Leads"
						value="156"
						icon={PeopleIcon}
						borderColor="hsl(199, 89%, 48%)"
					/>
				</Grid>
			</Grid>

			<Grid container spacing={3} sx={{ mb: 3 }}>
				{/* Recent Leads */}
				<Grid size={{ xs: 12, lg: 8 }}>
					<Card>
						<Box
							sx={{
								p: 2,
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Recent Leads
							</Typography>
							<MuiLink
								component={Link}
								to="/leads"
								underline="hover"
								fontSize={14}
							>
								View all
							</MuiLink>
						</Box>
						<TableContainer>
							<Table size="small">
								<TableHead>
									<TableRow>
										<TableCell>ID</TableCell>
										<TableCell>Name</TableCell>
										<TableCell>School</TableCell>
										<TableCell>Class</TableCell>
										<TableCell>Source</TableCell>
										<TableCell>Status</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{recentLeads.map(lead => (
										<TableRow key={lead.id} hover>
											<TableCell
												sx={{
													fontFamily: "monospace",
													fontSize: 12,
													color: "text.secondary",
												}}
											>
												{lead.id}
											</TableCell>
											<TableCell sx={{ fontWeight: 500 }}>
												{lead.name}
											</TableCell>
											<TableCell
												sx={{ color: "text.secondary" }}
											>
												{lead.school}
											</TableCell>
											<TableCell
												sx={{ color: "text.secondary" }}
											>
												{lead.class}
											</TableCell>
											<TableCell
												sx={{ color: "text.secondary" }}
											>
												{lead.source}
											</TableCell>
											<TableCell>
												<Chip
													label={lead.status}
													color={
														statusChipColor[
															lead.status
														]
													}
													size="small"
													variant="outlined"
												/>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</TableContainer>
					</Card>
				</Grid>

				{/* Active Campaigns */}
				<Grid size={{ xs: 12, lg: 4 }}>
					<Card>
						<Box
							sx={{
								p: 2,
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Active Campaigns
							</Typography>
						</Box>
						<CardContent
							sx={{
								display: "flex",
								flexDirection: "column",
								gap: 2,
							}}
						>
							{activeCampaigns.map(campaign => (
								<Box
									key={campaign.name}
									sx={{
										p: 1.5,
										borderRadius: 1,
										bgcolor: "action.hover",
									}}
								>
									<Box
										sx={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "flex-start",
											mb: 1,
										}}
									>
										<Typography
											variant="body2"
											fontWeight={500}
										>
											{campaign.name}
										</Typography>
										<Chip
											label={campaign.type}
											size="small"
											color={
												campaign.type === "Bootcamp"
													? "info"
													: "warning"
											}
											variant="outlined"
										/>
									</Box>
									<Box
										sx={{ display: "flex", gap: 2, mb: 1 }}
									>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												display: "flex",
												alignItems: "center",
												gap: 0.5,
											}}
										>
											<GpsFixedIcon
												sx={{ fontSize: 14 }}
											/>{" "}
											{campaign.leads} leads
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												display: "flex",
												alignItems: "center",
												gap: 0.5,
											}}
										>
											<PhoneIcon sx={{ fontSize: 14 }} />{" "}
											{campaign.connected} connected
										</Typography>
									</Box>
									<LinearProgress
										variant="determinate"
										value={
											(campaign.connected /
												campaign.leads) *
											100
										}
										sx={{ height: 6, borderRadius: 3 }}
									/>
								</Box>
							))}
						</CardContent>
					</Card>
				</Grid>
			</Grid>

			<CreateUserModal
				open={openCreateUser}
				onClose={handleCloseCreateUser}
			/>
			<Menu
				anchorEl={actionAnchor}
				open={actionOpen}
				onClose={handleActionClose}
			>
				<MenuItem onClick={handleCreateUser}>
					<PersonAddOutlined sx={{ mr: 1 }} />
					Create User
				</MenuItem>

				<MenuItem onClick={handleCreateCampaign}>
					<CampaignOutlined sx={{ mr: 1 }} />
					Create Campaign
				</MenuItem>
			</Menu>
		</Box>
	);
};

export default AdminDashboard;
