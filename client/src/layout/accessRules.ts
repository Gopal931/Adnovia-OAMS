import { roleValues } from "../constants";
import type { Session } from "../types";

export function getAccess(user: Session) {
	const isAdmin = user?.role === roleValues.Admin;
	const permissions: number[] = user?.permissions ?? [];

	return {
		isAuthenticated: !!user,
		isAdmin,

		isCaller: !isAdmin && permissions.includes(1),
		isOE: !isAdmin && permissions.includes(2),
		isReviewer: !isAdmin && permissions.includes(3),
	};
}
