export const getClearingKey = (userId: string, campaignId: string) =>
	`clearing-${userId}-${campaignId}`;

export const setClearingFlag = (userId: string, campaignId: string) =>
	localStorage.setItem(getClearingKey(userId, campaignId), "true");

export const removeClearingFlag = (userId: string, campaignId: string) =>
	localStorage.removeItem(getClearingKey(userId, campaignId));

export const isClearingPending = (userId: string, campaignId: string) =>
	localStorage.getItem(getClearingKey(userId, campaignId)) === "true";
