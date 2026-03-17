import { Routes, Route, Outlet, Navigate } from "react-router-dom";
import Login from "../pages/Login";
import { useAuth } from "../contexts/AuthContext";
import { useEffect } from "react";
import FullScreenLoader from "../component/FullScreenLoader";
import RedirectToLogin from "../component/RedirectToLogin";
import AuthenticatedRedirect from "../component/AuthenticatedRedirect";
import { getAccess } from "./accessRules";
import DashboardSidebar from "../layout/DashboardSidebar";
import Dashboard from "../pages/Dashboard";
import UpdatePassword from "../pages/updatePassword";
import Users from "../pages/Users";
import CampaignPage from "../pages/Campaigns";

function AppLayout() {
	const { user, fetchUser, loading } = useAuth();

	useEffect(() => {
		fetchUser();
	}, [fetchUser]);

	if (loading) return <FullScreenLoader />;

	if (!user) {
		return (
			<Routes>
				<Route path="/login" element={<Login />} />
				<Route path="/forgot-password" element={<Login />} />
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
									path="/campaigns"
									element={<CampaignPage />}
								/>

								<Route
									path="/reports"
									element={<div>repor</div>}
								/>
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
