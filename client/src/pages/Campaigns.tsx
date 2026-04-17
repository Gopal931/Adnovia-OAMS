import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { getAccess } from "../layout/accessRules";
import { useNotification } from "../contexts/NotificationContext";
import apiClient from "../config/axios";
import type { Campaign } from "../types/index";
import type { GridPaginationModel } from "@mui/x-data-grid";
import AdminCampaigns from "../component/Campaigns/AdminCampaigns";
import CallerCampaigns from "../component/Campaigns/CallerCampaigns";
import { getErrorMessage } from "../component/common/index";
import { usePageFilters } from "../hooks/usePageFilters";

const defaultCampaignFilters = {
	searchTerm: "",
	statusFilter: "",
	typeFilter: "",
	startDate: "",
	endDate: "",
};
const CampaignPage = () => {
	const { user } = useAuth();
	const access = getAccess(user!);
	const { showNotification } = useNotification();

	const { filters, setFilters } = usePageFilters(
		"campaigns",
		defaultCampaignFilters
	);

	const searchTerm = filters.searchTerm ?? "";
	const statusFilter = filters.statusFilter ?? "";
	const typeFilter = filters.typeFilter ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const [campaigns, setCampaigns] = useState<Campaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [totalCampaigns, setTotalCampaigns] = useState(0);
	const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);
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
					status: statusFilter,
					type: typeFilter,
					startDate,
					endDate,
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
	}, [debouncedSearchTerm, statusFilter, typeFilter, startDate, endDate]);

	useEffect(() => {
		fetchCampaigns();
	}, [
		paginationModel,
		debouncedSearchTerm,
		statusFilter,
		typeFilter,
		startDate,
		endDate,
	]);

	const setSearchTerm = (v: string) => setFilters({ searchTerm: v });
	const setStatusFilter = (v: string) => setFilters({ statusFilter: v });
	const setTypeFilter = (v: string) => setFilters({ typeFilter: v });
	const setStartDate = (v: string) => setFilters({ startDate: v });
	const setEndDate = (v: string) => setFilters({ endDate: v });

	const filterProps = {
		searchTerm,
		setSearchTerm,
		typeFilter,
		setTypeFilter,
		startDate,
		setStartDate,
		endDate,
		setEndDate,
	};

	return (
		<>
			{access.isAdmin && (
				<AdminCampaigns
					campaigns={campaigns}
					loading={loading}
					totalCampaigns={totalCampaigns}
					paginationModel={paginationModel}
					setPaginationModel={setPaginationModel}
					fetchCampaigns={fetchCampaigns}
					statusFilter={statusFilter}
					setStatusFilter={setStatusFilter}
					{...filterProps}
				/>
			)}
			{access.isCaller && (
				<CallerCampaigns
					campaigns={campaigns}
					loading={loading}
					totalCampaigns={totalCampaigns}
					paginationModel={paginationModel}
					setPaginationModel={setPaginationModel}
					{...filterProps}
				/>
			)}
		</>
	);
};

export default CampaignPage;
