import { useState } from "react";
import {
	Box,
	Button,
	Switch,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	Select,
	TextField,
	Tooltip,
	Typography,
	Stack,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";

import CreateCampaignModal from "../Modals/campaignCreateModal";
import CallerModal from "../Modals/CallerModal";
import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";

import type { Campaign } from "../../types/index";
import { useNavigate } from "react-router-dom";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { getErrorMessage, formatDate, todayDate } from "../common/index";
import { usePageFilters } from "../../hooks/usePageFilters";

interface AdminCampaignsProps {
	campaigns: Campaign[];
	loading: boolean;
	totalCampaigns: number;
	searchTerm: string;
	setSearchTerm: (value: string) => void;
	paginationModel: GridPaginationModel;
	setPaginationModel: React.Dispatch<
		React.SetStateAction<GridPaginationModel>
	>;
	fetchCampaigns: () => void;
	statusFilter: string;
	setStatusFilter: (value: string) => void;
	typeFilter: string;
	setTypeFilter: (value: string) => void;
	startDate: string;
	setStartDate: (value: string) => void;
	endDate: string;
	setEndDate: (value: string) => void;
}

function AdminCampaigns({
	campaigns,
	loading,
	totalCampaigns,
	searchTerm,
	setSearchTerm,
	paginationModel,
	setPaginationModel,
	fetchCampaigns,
	statusFilter,
	setStatusFilter,
	typeFilter,
	setTypeFilter,
	startDate,
	setStartDate,
	endDate,
	setEndDate,
}: AdminCampaignsProps) {
	const { showNotification } = useNotification();
	const navigate = useNavigate();
	const { resetFilters } = usePageFilters("campaigns", {});

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
		null
	);
	const [modalOpen, setModalOpen] = useState(false);
	const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(
		null
	);
	const [callerModalCampaign, setCallerModalCampaign] =
		useState<Campaign | null>(null);

	const open = Boolean(anchorEl);

	const hasActiveFilters =
		searchTerm !== "" ||
		statusFilter !== "" ||
		typeFilter !== "" ||
		startDate !== "" ||
		endDate !== "";

	const handleMenuOpen = (
		event: React.MouseEvent<HTMLElement>,
		campaign: Campaign
	) => {
		setAnchorEl(event.currentTarget);
		setSelectedCampaign(campaign);
	};

	const handleMenuClose = () => {
		setAnchorEl(null);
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
			flex: 0.9,
			minWidth: 150,
			renderCell: (params: GridRenderCellParams<Campaign>) => {
				const description =
					params.row.campaignDescription || "No Description";
				const truncated =
					description.length > 100
						? `${description.slice(0, 100)}...`
						: description;
				return (
					<Tooltip title={truncated} placement="top">
						<Box
							sx={{
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: "nowrap",
								width: "100%",
							}}
						>
							{params.row.campaignName}
						</Box>
					</Tooltip>
				);
			},
		},
		{
			field: "createdAt",
			headerName: "Created Date",
			flex: 0.7,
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
			field: "callerCount",
			headerName: "Assigned Callers",
			flex: 0.7,
			minWidth: 120,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Button
					size="small"
					variant="text"
					onClick={event => {
						event.stopPropagation();
						setCallerModalCampaign(params.row);
					}}
					sx={{
						minWidth: 0,
						px: 1,
						textTransform: "none",
						fontWeight: 500,
					}}
				>
					{params.row.callerCount}
				</Button>
			),
		},
		{
			field: "leadCount",
			headerName: "Lead Count",
			flex: 0.6,
			minWidth: 90,
			valueGetter: (_, row) => row.leadCount ?? 0,
		},
		{
			field: "campaignStatus",
			headerName: "Campaign Status",
			flex: 0.6,
			minWidth: 100,
			renderCell: (params: GridRenderCellParams<Campaign>) => (
				<Switch
					checked={params.row.campaignStatus === "Active"}
					onClick={event => {
						event.stopPropagation();
						toggleStatus(params.row);
					}}
					size="small"
				/>
			),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 90,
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
		<Stack sx={{ height: "100%", overflow: "hidden" }}>
			<Box
				mb={1.5}
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" },
					gap: 1.5,
					alignItems: { xs: "stretch", sm: "center" },
					flexShrink: 0,
				}}
			>
				<TextField
					fullWidth
					size="small"
					placeholder="Search by campaign name"
					value={searchTerm}
					onChange={e => setSearchTerm(e.target.value)}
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
					sx={{ whiteSpace: "nowrap", flexShrink: 0, px: 3 }}
				>
					Create Campaign
				</Button>
			</Box>

			<Box mb={2} sx={{ flexShrink: 0 }}>
				{/* Mobile: status + type in one row | Desktop: all in one row */}
				<Box
					sx={{
						display: "flex",
						flexDirection: "row",
						gap: 1.5,
						mb: { xs: 1.5, sm: 0 },
						alignItems: "center",
					}}
				>
					<Select
						size="small"
						value={statusFilter}
						onChange={e => setStatusFilter(e.target.value)}
						displayEmpty
						sx={{ flex: 1, minWidth: 120 }}
					>
						<MenuItem value="">
							<Typography fontSize={13}>All Status</Typography>
						</MenuItem>
						<MenuItem value="Active">
							<Typography fontSize={13}>Active</Typography>
						</MenuItem>
						<MenuItem value="Inactive">
							<Typography fontSize={13}>Inactive</Typography>
						</MenuItem>
					</Select>

					<Select
						size="small"
						value={typeFilter}
						onChange={e => setTypeFilter(e.target.value)}
						displayEmpty
						sx={{ flex: 1, minWidth: 120 }}
					>
						<MenuItem value="">
							<Typography fontSize={13}>All Types</Typography>
						</MenuItem>
						<MenuItem value="Bootcamp">
							<Typography fontSize={13}>Bootcamp</Typography>
						</MenuItem>
						<MenuItem value="Admission">
							<Typography fontSize={13}>Admission</Typography>
						</MenuItem>
					</Select>

					{/* Desktop only — dates + clear in same row */}
					<TextField
						size="small"
						type="date"
						label="From Date"
						value={startDate}
						onChange={e => setStartDate(e.target.value)}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: todayDate },
						}}
						sx={{
							flex: 1,
							minWidth: 150,
							display: { xs: "none", sm: "flex" },
						}}
					/>
					<TextField
						size="small"
						type="date"
						label="To Date"
						value={endDate}
						onChange={e => setEndDate(e.target.value)}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: todayDate },
						}}
						sx={{
							flex: 1,
							minWidth: 150,
							display: { xs: "none", sm: "flex" },
						}}
					/>
					{hasActiveFilters && (
						<Button
							size="small"
							variant="outlined"
							color="error"
							onClick={resetFilters}
							sx={{
								whiteSpace: "nowrap",
								flexShrink: 0,
								display: { xs: "none", sm: "flex" },
							}}
						>
							Clear Filters
						</Button>
					)}
				</Box>

				<Box
					sx={{
						display: { xs: "flex", sm: "none" },
						flexDirection: "row",
						gap: 1.5,
						alignItems: "center",
						pt: 1,
					}}
				>
					<TextField
						size="small"
						type="date"
						label="From Date"
						value={startDate}
						onChange={e => setStartDate(e.target.value)}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: todayDate },
						}}
						sx={{ flex: 1 }}
					/>
					<TextField
						size="small"
						type="date"
						label="To Date"
						value={endDate}
						onChange={e => setEndDate(e.target.value)}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: todayDate },
						}}
						sx={{ flex: 1 }}
					/>
					{hasActiveFilters && (
						<Button
							size="small"
							variant="outlined"
							color="error"
							onClick={resetFilters}
							sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
						>
							Clear Filters
						</Button>
					)}
				</Box>
			</Box>

			<Box sx={{ flex: 1, overflow: "hidden", minHeight: 0 }}>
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
					sx={{ cursor: "pointer", height: "100%" }}
					slots={{
						noRowsOverlay: () => (
							<Stack
								height="100%"
								alignItems="center"
								justifyContent="center"
								spacing={1.5}
							>
								<Box
									sx={{
										width: 56,
										height: 56,
										borderRadius: "50%",
										bgcolor: "action.hover",
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
									}}
								>
									<CampaignOutlinedIcon
										sx={{
											fontSize: 28,
											color: "text.disabled",
										}}
									/>
								</Box>
								<Typography
									variant="body2"
									fontWeight={600}
									color="text.secondary"
								>
									No campaigns found
								</Typography>
								<Typography
									variant="caption"
									color="text.disabled"
								>
									{hasActiveFilters
										? "No campaigns match your filters."
										: "No campaigns have been created yet."}
								</Typography>
							</Stack>
						),
					}}
					slotProps={{
						loadingOverlay: {
							variant: "circular-progress",
							noRowsVariant: "circular-progress",
						},
					}}
				/>
			</Box>

			<Menu
				anchorEl={anchorEl}
				open={open}
				onClose={handleMenuClose}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				slotProps={{
					paper: {
						elevation: 3,
						sx: {
							"& .MuiMenuItem-root": { fontSize: 14, gap: 1.5 },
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
					<PeopleAltOutlinedIcon fontSize="small" color="primary" />
					View
				</MenuItem>
				<MenuItem
					onClick={() => {
						if (selectedCampaign)
							handleEditCampaign(selectedCampaign);
					}}
				>
					<EditIcon fontSize="small" color="info" />
					Edit
				</MenuItem>
				<MenuItem
					onClick={() => {
						if (selectedCampaign) toggleStatus(selectedCampaign);
						handleMenuClose();
					}}
					sx={{
						color:
							selectedCampaign?.campaignStatus === "Active"
								? "error.main"
								: "success.main",
					}}
				>
					{selectedCampaign?.campaignStatus === "Active" ? (
						<VisibilityOffIcon fontSize="small" color="error" />
					) : (
						<VisibilityIcon fontSize="small" color="success" />
					)}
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
			<CallerModal
				open={Boolean(callerModalCampaign)}
				onClose={() => setCallerModalCampaign(null)}
				campaign={callerModalCampaign}
			/>
		</Stack>
	);
}

export default AdminCampaigns;
