import { Box } from "@mui/material";
import { useAuth } from "../contexts/AuthContext";
import { getAccess } from "../layout/accessRules";
import AdminDashboard from "../component/Dashboard/AdminDashboard";
import CallerDashboard from "../component/Dashboard/CallerDashboard";

const Dashboard = () => {
	const { user } = useAuth();
	const access = getAccess(user!);

	return (
		<Box>
			{access.isAdmin && <AdminDashboard />}
			{access.isCaller && <CallerDashboard />}
		</Box>
	);
};

export default Dashboard;
