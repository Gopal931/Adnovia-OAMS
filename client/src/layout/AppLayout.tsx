import { Routes, Route, Outlet, Navigate } from "react-router-dom";
import Login from "../pages/Login";
import { useAuth } from "../contexts/AuthContext";
import FullScreenLoader from "../component/FullScreenLoader";
import RedirectToLogin from "../component/RedirectToLogin";
import AuthenticatedRedirect from "../component/AuthenticatedRedirect";
import { getAccess } from "./accessRules";
import DashboardSidebar from "../layout/DashboardSidebar";
import Dashboard from "../pages/Dashboard";
import UpdatePassword from "../pages/updatePassword";
import Users from "../pages/Users";
import CampaignPage from "../pages/Campaigns";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import CampaignDetails from "../pages/CampaignDetails";
import CampaignLeads from "../pages/CampaignLeads";
import CampaignActivity from "../pages/CampaignActivity";
import CampaignReports from "../pages/CampaignReports";
import AllLeadsPage from "../pages/AllLeads";
import LeadActivity from "../pages/LeadActivity";
import LeadTimeline from "../pages/LeadTimeline";
import OutreachAssignments from "../pages/OutreachAssignment";
import MyAssignments from "../pages/OE_Assignments";
import VisitReportsDashboard from "../pages/OE_visit";
function AppLayout() {
	const { user, loading } = useAuth();

	if (loading) return <FullScreenLoader />;

	if (!user) {
		return (
			<Routes>
				<Route path="/login" element={<Login />} />
				<Route path="/forgot-password" element={<ForgotPassword />} />
				<Route
					path="/reset-password/:token"
					element={<ResetPassword />}
				/>
				<Route path="*" element={<RedirectToLogin />} />
			</Routes>
		);
	}

	if (!user.isSetPassword) {
		return (
			<Routes>
				<Route path="/update-password" element={<UpdatePassword />} />
				<Route
					path="*"
					element={<Navigate to="/update-password" replace />}
				/>
			</Routes>
		);
	}

	const access = getAccess(user);

	return (
		<>
			<Routes>
				<Route
					element={
						<DashboardSidebar>
							<Outlet />
						</DashboardSidebar>
					}
				>
					{/* <Route
						path="/update-password"
						element={<UpdatePassword />}
					/> */}
					<>
						{/* Admin Controls */}
						{access.isAdmin && (
							<>
								<Route
									path="/dashboard"
									element={<Dashboard />}
								/>

								<Route path="/users" element={<Users />} />

								<Route
									path="/outreach-assignment"
									element={<OutreachAssignments />}
								/>

								<Route
									path="/campaigns"
									element={<CampaignPage />}
								/>

								<Route
									path="/reports"
									element={<CampaignReports />}
								/>

								<Route
									path="/campaign/:id"
									element={<CampaignDetails />}
								/>

								<Route
									path="/campaign/:id/leads"
									element={<CampaignLeads />}
								/>

								<Route
									path="/campaign/:id/campaign-activity"
									element={<CampaignActivity />}
								/>
								<Route
									path="/all-leads"
									element={<AllLeadsPage />}
								/>
								<Route
									path="/lead-activity"
									element={<LeadActivity />}
								/>
								<Route
									path="/leads/:leadId/timeline"
									element={<LeadTimeline />}
								/>
							</>
						)}
						{access.isCaller && (
							<>
								<Route
									path="/dashboard"
									element={<Dashboard />}
								/>
								<Route
									path="/campaigns"
									element={<CampaignPage />}
								/>
								<Route
									path="/campaign/:id"
									element={<CampaignDetails />}
								/>
								<Route
									path="/campaign/:id/leads"
									element={<CampaignLeads />}
								/>
							</>
						)}

						{access.isOE && (
							<>
								{/* <Route
									path="/dashboard"
									element={<Dashboard />}
								/> */}
								<Route
									path="/my-visits"
									element={<VisitReportsDashboard />}
								/>
								<Route
									path="/my-assignments"
									element={<MyAssignments />}
								/>
							</>
						)}

						{/* Permission 3: Reviewer */}
						{access.isReviewer && (
							<>
								{/* Dashboard if not already added by caller */}
							</>
						)}

						<Route path="*" element={<AuthenticatedRedirect />} />
					</>
				</Route>
			</Routes>
		</>
	);
}

export default AppLayout;
