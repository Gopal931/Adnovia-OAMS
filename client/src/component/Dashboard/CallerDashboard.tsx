import {
	Box,
	Card,
	CardContent,
	Chip,
	Divider,
	Grid,
	Typography,
} from "@mui/material";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import PhoneCallbackOutlinedIcon from "@mui/icons-material/PhoneCallbackOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import TrackChangesOutlinedIcon from "@mui/icons-material/TrackChangesOutlined";
import TrendingUpOutlinedIcon from "@mui/icons-material/TrendingUpOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import StatCard from "../StatCard";

const assignedCampaigns = [
	{
		name: "Maite Jacobsonn",
		type: "Bootcamp",
		leads: 14,
		status: "Active",
	},
	{
		name: "CodeQuotient Campaign at Panchkula",
		type: "Bootcamp",
		leads: 26,
		status: "Active",
	},
	{
		name: "Narendar Campaign",
		type: "Admission",
		leads: 1400,
		status: "Inactive",
	},
];

const recentCalls = [
	{
		name: "Ashish Chaudhary",
		campaign: "Narendar Campaign",
		duration: "2:34",
		status: "No Answer",
	},
	{
		name: "Aryan Agarwal",
		campaign: "Narendar Campaign",
		duration: "5:12",
		status: "Interested",
	},
	{
		name: "Priya Sharma",
		campaign: "Maite Jacobsonn",
		duration: "3:45",
		status: "Follow Up",
	},
	{
		name: "Rahul Verma",
		campaign: "Maite Jacobsonn",
		duration: "6:20",
		status: "Interested",
	},
	{
		name: "Sneha Gupta",
		campaign: "CodeQuotient Campaign at Panchkula",
		duration: "8:10",
		status: "Converted",
	},
];

const callStatusColor: Record<
	string,
	"default" | "success" | "warning" | "error" | "primary" | "info"
> = {
	"No Answer": "default",
	Interested: "primary",
	"Follow Up": "warning",
	Converted: "success",
	"Not Interested": "error",
};

const CallerDashboard = () => {
	return (
		<Box sx={{ p: 1 }}>
			{/* Row 1 Stats */}
			<Grid container spacing={2} sx={{ mb: 2 }}>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Assigned Campaigns"
						value="3"
						icon={CampaignOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Total Leads"
						value="48"
						icon={PeopleAltOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Calls Today"
						value="12"
						icon={PhoneCallbackOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Calls This Week"
						value="67"
						icon={PhoneOutlinedIcon}
					/>
				</Grid>
			</Grid>

			{/* Row 2 Stats */}
			<Grid container spacing={2} sx={{ mb: 3 }}>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Conversions (Week)"
						value="3"
						icon={TrackChangesOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Conversion Rate"
						value="4.5%"
						icon={TrendingUpOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Avg Call Duration"
						value="3:45"
						icon={AccessTimeOutlinedIcon}
					/>
				</Grid>
				<Grid size={{ xs: 12, md: 6, lg: 3 }}>
					<StatCard
						title="Pending Follow-ups"
						value="8"
						icon={EventAvailableOutlinedIcon}
					/>
				</Grid>
			</Grid>

			{/* Bottom Section */}
			<Grid container spacing={3}>
				{/* Assigned Campaigns */}
				<Grid size={{ xs: 12, lg: 6 }}>
					<Card variant="outlined">
						<Box
							sx={{
								p: 2,
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Assigned Campaigns
							</Typography>
						</Box>
						<CardContent sx={{ p: 0 }}>
							{assignedCampaigns.map((campaign, index) => (
								<Box key={campaign.name}>
									<Box
										sx={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
											px: 2,
											py: 1.5,
										}}
									>
										<Box>
											<Typography
												variant="body2"
												fontWeight={500}
											>
												{campaign.name}
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
											>
												{campaign.type} ·{" "}
												{campaign.leads} leads
											</Typography>
										</Box>
										<Chip
											label={campaign.status}
											size="small"
											color={
												campaign.status === "Active"
													? "success"
													: "default"
											}
											variant="outlined"
										/>
									</Box>
									{index < assignedCampaigns.length - 1 && (
										<Divider />
									)}
								</Box>
							))}
						</CardContent>
					</Card>
				</Grid>

				{/* Recent Calls */}
				<Grid size={{ xs: 12, lg: 6 }}>
					<Card variant="outlined">
						<Box
							sx={{
								p: 2,
								borderBottom: 1,
								borderColor: "divider",
							}}
						>
							<Typography variant="subtitle1" fontWeight={600}>
								Recent Calls
							</Typography>
						</Box>
						<CardContent sx={{ p: 0 }}>
							{recentCalls.map((call, index) => (
								<Box key={index}>
									<Box
										sx={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
											px: 2,
											py: 1.5,
										}}
									>
										<Box>
											<Typography
												variant="body2"
												fontWeight={500}
											>
												{call.name}
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
											>
												{call.campaign} ·{" "}
												{call.duration}
											</Typography>
										</Box>
										<Chip
											label={call.status}
											size="small"
											color={callStatusColor[call.status]}
											variant="outlined"
										/>
									</Box>
									{index < recentCalls.length - 1 && (
										<Divider />
									)}
								</Box>
							))}
						</CardContent>
					</Card>
				</Grid>
			</Grid>
		</Box>
	);
};

export default CallerDashboard;
