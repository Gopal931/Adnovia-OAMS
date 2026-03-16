import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const RedirectToLogin = () => {
	const navigate = useNavigate();
	const location = useLocation();

	useEffect(() => {
		const redirectUrl = location.pathname + location.search;
		// console.log("RedirectToLogin capturing:", redirectUrl);
		sessionStorage.setItem("redirectUrl", redirectUrl);
		navigate("/login", { replace: true });
	}, [navigate, location]);

	return null;
};

export default RedirectToLogin;
