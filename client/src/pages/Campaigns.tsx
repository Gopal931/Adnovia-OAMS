import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { getAccess } from "../layout/accessRules";
import { useNotification } from "../contexts/NotificationContext";
import apiClient from "../config/axios";
import type { Campaign } from "../types/index";
import type { GridPaginationModel } from "@mui/x-data-grid";
import { isAxiosError } from "axios";
import AdminCampaigns from "../component/Campaigns/AdminCampaigns";
import CallerCampaigns from "../component/Campaigns/CallerCampaigns";

const getErrorMessage = (error: unknown) => {
	if (isAxiosError(error)) {
		return (
			error.response?.data?.message ||
			error.message ||
			"Something went wrong"
		);
	}
	return "Something went wrong";
};

const CampaignPage = () => {
	const { user } = useAuth();
	const access = getAccess(user!);
	const { showNotification } = useNotification();

	const [campaigns, setCampaigns] = useState<Campaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [totalCampaigns, setTotalCampaigns] = useState(0);
	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{ page: 0, pageSize: 10 }
	);

	const fetchCampaigns = async () => {
		setLoading(true);
		try {
			const res = await apiClient.get("/api/campaigns/get-campaigns", {
				params: {
					page: paginationModel.page + 1,
					limit: paginationModel.pageSize,
					search: debouncedSearchTerm.trim(),
				},
			});
			setCampaigns(res.data.data ?? []);
			setTotalCampaigns(res.data.pagination?.total ?? 0);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		const timeoutId = window.setTimeout(() => {
			setDebouncedSearchTerm(searchTerm);
		}, 400);
		return () => window.clearTimeout(timeoutId);
	}, [searchTerm]);

	useEffect(() => {
		setPaginationModel(prev => {
			if (prev.page === 0) return prev;
			return { ...prev, page: 0 };
		});
	}, [debouncedSearchTerm]);

	useEffect(() => {
		fetchCampaigns();
	}, [paginationModel, debouncedSearchTerm]);

	return (
		<>
			{access.isAdmin && (
				<AdminCampaigns
					campaigns={campaigns}
					loading={loading}
					totalCampaigns={totalCampaigns}
					searchTerm={searchTerm}
					setSearchTerm={setSearchTerm}
					paginationModel={paginationModel}
					setPaginationModel={setPaginationModel}
					fetchCampaigns={fetchCampaigns}
				/>
			)}
			{access.isCaller && (
				<CallerCampaigns
					campaigns={campaigns}
					loading={loading}
					totalCampaigns={totalCampaigns}
					searchTerm={searchTerm}
					setSearchTerm={setSearchTerm}
					paginationModel={paginationModel}
					setPaginationModel={setPaginationModel}
				/>
			)}
		</>
	);
};

export default CampaignPage;
