import { useEffect, useState } from "react";
import {
	Box,
	Button,
	Chip,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	TextField,
	Tooltip,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import { isAxiosError } from "axios";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";

import CreateCampaignModal from "../component/Modals/campaignCreateModal";
import apiClient from "../config/axios";
import { useNotification } from "../contexts/NotificationContext";

import type { Campaign } from "../types";
import { useNavigate } from "react-router-dom";

const getErrorMessage = (error: unknown) => {
	if (isAxiosError(error)) {
		return (
			error.response?.data?.message ||
			error.response?.data?.error ||
			error.message ||
			"Something went wrong"
		);
	}

	return "Something went wrong";
};

const formatDate = (value?: string) => {
	if (!value) {
		return "-";
	}

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}

	return new Intl.DateTimeFormat("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
};

const getAssignedCallerCount = (campaign: Campaign) =>
	Array.isArray(campaign.assignedToCaller)
		? campaign.assignedToCaller.length
		: 0;

const getCertificationDate = (campaign: Campaign) =>
	campaign.campaignType === "Bootcamp"
		? formatDate(campaign.bootcampCampaignMetaData?.dateOfCertification)
		: "-";

function CampaignsPage() {
	const { showNotification } = useNotification();
	const navigate = useNavigate();

	const [campaigns, setCampaigns] = useState<Campaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [totalCampaigns, setTotalCampaigns] = useState(0);
	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{
			page: 0,
			pageSize: 10,
		}
	);

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
		null
	);
	const [modalOpen, setModalOpen] = useState(false);
	const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(
		null
	);

	const open = Boolean(anchorEl);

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
			if (prev.page === 0) {
				return prev;
			}

			return {
				...prev,
				page: 0,
			};
		});
	}, [debouncedSearchTerm]);

	useEffect(() => {
		fetchCampaigns();
	}, [paginationModel, debouncedSearchTerm]);

	const handleMenuOpen = (
		event: React.MouseEvent<HTMLElement>,
		campaign: Campaign
	) => {
		setAnchorEl(event.currentTarget);
		setSelectedCampaign(campaign);
	};

	const handleMenuClose = () => {
		setAnchorEl(null);
		setSelectedCampaign(null);
	};

	const handleEditCampaign = (campaign: Campaign) => {
		setEditingCampaign(campaign);
		setModalOpen(true);
		handleMenuClose();
	};

	const handleCreateCampaign = () => {
		setEditingCampaign(null);
		setModalOpen(true);
	};

	const toggleStatus = async (campaign: Campaign) => {
		try {
			await apiClient.patch(`/api/campaigns/${campaign._id}/status`, {
				campaignStatus:
					campaign.campaignStatus === "Active"
						? "Inactive"
						: "Active",
			});

			showNotification("Campaign status updated", "success");
			fetchCampaigns();
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		}
	};

	const columns: GridColDef[] = [
		{
			field: "campaignName",
			headerName: "Name",
			flex: 1.1,
			minWidth: 180,
		},
		{
			field: "createdAt",
			headerName: "Created Date",
			flex: 0.9,
			minWidth: 140,
			valueFormatter: value => formatDate(value),
		},
		{
			field: "campaignType",
			headerName: "Type",
			flex: 0.9,
			minWidth: 120,
		},
		{
			field: "campaignDescription",
			headerName: "Description",
			flex: 1.6,
			minWidth: 240,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Tooltip title={params.row.campaignDescription || "-"}>
					<Box
						sx={{
							overflow: "hidden",
							textOverflow: "ellipsis",
							whiteSpace: "nowrap",
							width: "100%",
						}}
					>
						{params.row.campaignDescription || "-"}
					</Box>
				</Tooltip>
			),
		},
		{
			field: "assignedToCaller",
			headerName: "Assigned Callers",
			flex: 0.8,
			minWidth: 150,
			valueGetter: (_, row) => getAssignedCallerCount(row),
		},
		{
			field: "leadCount",
			headerName: "Lead Count",
			flex: 0.7,
			minWidth: 120,
			valueGetter: (_, row) => row.leadCount ?? 0,
		},
		{
			field: "dateOfCertification",
			headerName: "Certificate Date",
			flex: 0.9,
			minWidth: 160,
			valueGetter: (_, row) => getCertificationDate(row),
		},
		{
			field: "campaignStatus",
			headerName: "Status",
			flex: 0.8,
			minWidth: 120,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Chip
					label={params.row.campaignStatus || "Unknown"}
					color={
						params.row.campaignStatus === "Active"
							? "success"
							: "default"
					}
					size="small"
				/>
			),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 80,
			sortable: false,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<IconButton
					size="small"
					onClick={event => {
						event.stopPropagation();
						handleMenuOpen(event, params.row);
					}}
				>
					<MoreVertIcon />
				</IconButton>
			),
		},
	];

	return (
		<Box>
			<Box
				mb={2}
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" },
					justifyContent: "space-between",
					alignItems: { xs: "stretch", sm: "center" },
					gap: 2,
				}}
			>
				<TextField
					fullWidth
					size="small"
					placeholder="Search campaigns by name, type, or created date"
					value={searchTerm}
					onChange={event => setSearchTerm(event.target.value)}
					slotProps={{
						input: {
							startAdornment: (
								<InputAdornment position="start">
									<SearchIcon fontSize="small" />
								</InputAdornment>
							),
						},
					}}
				/>

				<Button
					variant="contained"
					onClick={handleCreateCampaign}
					sx={{
						width: { xs: "100%", sm: "auto" },
						whiteSpace: "nowrap",
						px: 3,
					}}
				>
					Create Campaign
				</Button>
			</Box>

			<Box height={600}>
				<DataGrid
					rows={campaigns}
					columns={columns}
					getRowId={row => row._id}
					rowCount={totalCampaigns}
					paginationMode="server"
					paginationModel={paginationModel}
					onPaginationModelChange={setPaginationModel}
					pageSizeOptions={[5, 10, 25, 50]}
					loading={loading}
					onRowClick={params =>
						navigate(`/campaign/${params.row._id}`)
					}
					sx={{ cursor: "pointer" }}
					slotProps={{
						loadingOverlay: {
							variant: "circular-progress",
							noRowsVariant: "circular-progress",
						},
					}}
				/>
			</Box>

			<Menu anchorEl={anchorEl} open={open} onClose={handleMenuClose}>
				<MenuItem
					onClick={() => {
						if (selectedCampaign) {
							handleEditCampaign(selectedCampaign);
						}
					}}
				>
					Edit
				</MenuItem>

				<MenuItem
					onClick={() => {
						if (selectedCampaign) {
							toggleStatus(selectedCampaign);
						}
						handleMenuClose();
					}}
				>
					{selectedCampaign?.campaignStatus === "Active"
						? "Inactive"
						: "Active"}
				</MenuItem>
			</Menu>

			<CreateCampaignModal
				open={modalOpen}
				onClose={() => {
					setModalOpen(false);
					setEditingCampaign(null);
				}}
				onSuccess={fetchCampaigns}
				campaignToEdit={editingCampaign}
			/>
		</Box>
	);
}

export default CampaignsPage;
