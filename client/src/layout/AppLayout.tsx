import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import Login from "../pages/Login";
import { useAuth } from "../contexts/AuthContext";
import { useEffect } from "react";
import FullScreenLoader from "../component/FullScreenLoader";
import RedirectToLogin from "../component/RedirectToLogin";
import AuthenticatedRedirect from "../component/AuthenticatedRedirect";
import { getAccess } from "./accessRules";
import DashboardSidebar from "../layout/DashboardSidebar";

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
				<Route path="*" element={<RedirectToLogin />} />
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
					<>
						<Route path="/dashboard" element={<div>hello</div>} />

						{/* Admin Controls */}
						{access.isAdmin && <></>}
						<Route path="*" element={<AuthenticatedRedirect />} />
					</>
				</Route>
			</Routes>
		</>
	);
}

export default AppLayout;
