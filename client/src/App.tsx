import AppLayout from "./layout/AppLayout";
import { useAuth } from "./contexts/AuthContext";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import FullScreenLoader from "./component/FullScreenLoader";

const App = () => {
	const { user, loading } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [isSessionChecked, setIsSessionChecked] = useState(false);

	const handleSessionRedirects = useCallback(() => {
		if (user?._id) {
			const redirectUrl = sessionStorage.getItem("redirectUrl");

			if (!redirectUrl) {
				navigate(`${location.pathname}`, {
					replace: true,
				});
				return;
			}
			if (redirectUrl) {
				navigate(redirectUrl, {
					replace: true,
				});
				sessionStorage.removeItem("redirectUrl");
			}
		}
	}, [user, location.pathname, navigate]);

	useEffect(() => {
		if (!loading && !isSessionChecked) {
			handleSessionRedirects();
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setIsSessionChecked(true);
		}
	}, [loading, isSessionChecked, handleSessionRedirects]);

	if (loading || !isSessionChecked) return <FullScreenLoader />;
	return <AppLayout />;
};

export default App;
