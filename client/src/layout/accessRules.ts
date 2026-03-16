import { roleValues } from "../constants";
import type { Session } from "../types";

export function getAccess(user: Session) {
	return {
		isAuthenticated: !!user,

		isAdmin: user?.role === roleValues.Admin,
		isCaller: user?.role === roleValues.Caller,
	};
}
