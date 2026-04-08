import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { roleValues } from "../constants";
import { useEffect, useState } from "react";

const AuthenticatedRedirect = () => {
	const { user } = useAuth();
	const location = useLocation();
	const navigate = useNavigate();

	// Capture the redirect target once on mount.
	// This prevents race conditions where re-renders might find sessionStorage empty if we cleared it too early.
	const [redirectTarget] = useState<string | null | undefined>(() => {
		const session = sessionStorage.getItem("redirectUrl");
		const state = location.state?.from?.pathname;
		return session || state;
	});

	useEffect(() => {
		// console.log("AuthenticatedRedirect: Checking Logic", {
		// 	sessionRedirectUrl: redirectTarget,
		// 	currentSelect: location.pathname,
		// });

		if (redirectTarget && redirectTarget !== "/login") {
			const currentUrl = location.pathname + location.search;
			if (currentUrl === redirectTarget) {
				// console.warn(
				// 	"AuthenticatedRedirect: Loop detected. Ignoring redirectTarget.",
				// 	redirectTarget
				// );
			} else {
				// console.log(
				// 	"AuthenticatedRedirect: Navigating to remembered URL:",
				// 	redirectTarget
				// );
				sessionStorage.removeItem("redirectUrl");
				navigate(redirectTarget, { replace: true });
				return;
			}
		}

		if (!user) {
			navigate("/login", { replace: true });
			return;
		}

		let target = "/login";
		if (!user.isSetPassword) {
			target = "/update-password";
		} else if (user.role === roleValues.Admin) {
			target = "/dashboard";
		} else if (user.role === roleValues.Caller) {
			target = "/dashboard";
		}

		if (location.pathname === target) {
			// console.warn(
			// 	"AuthenticatedRedirect: Stuck on default target. Cannot navigate.",
			// 	target
			// );
			return; // Avoid loop
		}

		// console.log("AuthenticatedRedirect: Defaulting to:", target);
		navigate(target, { replace: true });
	}, [user, redirectTarget, navigate, location.pathname, location.search]);

	return null;
};

export default AuthenticatedRedirect;
