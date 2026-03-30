import { useEffect, useState } from "react";
import {
	Box,
	Button,
	Switch,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	TextField,
	Tooltip,
	Divider,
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

import VisibilityIcon from "@mui/icons-material/Visibility";
import EditIcon from "@mui/icons-material/Edit";
import FullScreenLoader from "../component/FullScreenLoader";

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

const truncateText = (text: string, wordLimit: number = 20) => {
	if (!text) return "No description";
	const words = text.split(" ");
	if (words.length <= wordLimit) return text;
	return words.slice(0, wordLimit).join(" ") + "...";
};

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
	const [isStatusUpdating, setIsStatusUpdating] = useState(false);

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
		setIsStatusUpdating(true);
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
		} finally {
			setIsStatusUpdating(false);
		}
	};
	if (isStatusUpdating) return <FullScreenLoader />;

	const columns: GridColDef[] = [
		{
			field: "campaignName",
			headerName: "Name",
			flex: 1.1,
			minWidth: 180,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Tooltip
					title={truncateText(params.row.campaignDescription ?? "")}
					placement="bottom-start"
				>
					<Box
						sx={{
							overflow: "hidden",
							textOverflow: "ellipsis",
							whiteSpace: "nowrap",
							width: "100%",
							cursor: "pointer",
						}}
					>
						{params.row.campaignName}
					</Box>
				</Tooltip>
			),
		},
		{
			field: "createdAt",
			headerName: "Created Date",
			flex: 0.9,
			minWidth: 110,
			valueFormatter: value => formatDate(value),
		},
		{
			field: "campaignType",
			headerName: "Type",
			flex: 0.9,
			minWidth: 120,
		},
		{
			field: "assignedToCaller",
			headerName: "Assigned Callers",
			flex: 0.8,
			minWidth: 120,
			valueGetter: (_, row) => getAssignedCallerCount(row),
		},
		{
			field: "leadCount",
			headerName: "Lead Count",
			flex: 0.7,
			minWidth: 90,
			valueGetter: (_, row) => row.leadCount ?? 0,
		},
		{
			field: "campaignStatus",
			headerName: "Campaign Status",
			flex: 0.8,
			minWidth: 120,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Switch
					checked={params.row.campaignStatus === "Active"}
					onChange={() => toggleStatus(params.row)}
					size="small"
				/>
			),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 70,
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
				onRowClick={params => navigate(`/campaign/${params.row._id}`)}
				sx={{
					cursor: "pointer",
				}}
				slotProps={{
					loadingOverlay: {
						variant: "circular-progress",
						noRowsVariant: "circular-progress",
					},
				}}
			/>

			<Menu
				anchorEl={anchorEl}
				open={open}
				onClose={handleMenuClose}
				anchorOrigin={{
					vertical: "bottom",
					horizontal: "left",
				}}
				transformOrigin={{
					vertical: "top",
					horizontal: "right",
				}}
				slotProps={{
					paper: {
						elevation: 2,
						sx: {
							minWidth: 140,
							borderRadius: 1,
							"& .MuiMenuItem-root": {
								fontSize: 14,
								gap: 1,
								py: 1,
							},
						},
					},
				}}
			>
				<MenuItem
					onClick={() => {
						if (selectedCampaign) {
							navigate(`/campaign/${selectedCampaign._id}`);
							handleMenuClose();
						}
					}}
				>
					<VisibilityIcon fontSize="small" />
					View
				</MenuItem>

				<MenuItem
					onClick={() => {
						if (selectedCampaign) {
							handleEditCampaign(selectedCampaign);
						}
					}}
				>
					<EditIcon fontSize="small" />
					Edit
				</MenuItem>

				<Divider sx={{ my: 0.5 }} />

				<MenuItem
					onClick={() => {
						if (selectedCampaign) {
							toggleStatus(selectedCampaign);
						}
						handleMenuClose();
					}}
					sx={{
						color:
							selectedCampaign?.campaignStatus === "Active"
								? "error.main"
								: "success.main",
					}}
				>
					{selectedCampaign?.campaignStatus === "Active"
						? "Set Inactive"
						: "Set Active"}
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
