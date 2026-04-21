import { useState } from "react";
import {
	Box,
	Button,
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
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";

import type { Campaign } from "../../types/index";
import { useNavigate } from "react-router-dom";
import { formatDate, todayDate } from "../common/index";
import { usePageFilters } from "../../hooks/usePageFilters";

interface CallerCampaignsProps {
	campaigns: Campaign[];
	loading: boolean;
	totalCampaigns: number;
	searchTerm: string;
	setSearchTerm: (value: string) => void;
	paginationModel: GridPaginationModel;
	setPaginationModel: React.Dispatch<
		React.SetStateAction<GridPaginationModel>
	>;
	typeFilter: string;
	setTypeFilter: (value: string) => void;
	startDate: string;
	setStartDate: (value: string) => void;
	endDate: string;
	setEndDate: (value: string) => void;
}

function CallerCampaigns({
	campaigns,
	loading,
	totalCampaigns,
	searchTerm,
	setSearchTerm,
	paginationModel,
	setPaginationModel,
	typeFilter,
	setTypeFilter,
	startDate,
	setStartDate,
	endDate,
	setEndDate,
}: CallerCampaignsProps) {
	const navigate = useNavigate();
	const { resetFilters } = usePageFilters("campaigns", {});

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
		null
	);

	const open = Boolean(anchorEl);

	const hasActiveFilters =
		searchTerm !== "" ||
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
		setSelectedCampaign(null);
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
			flex: 0.9,
			minWidth: 110,
			valueFormatter: value => formatDate(value),
		},
		{
			field: "campaignType",
			headerName: "Type",
			flex: 0.7,
			minWidth: 120,
		},
		{
			field: "assignedLeadCount",
			headerName: "Assigned Leads",
			flex: 0.6,
			minWidth: 90,
			align: "center",
			headerAlign: "center",
			valueGetter: (
				_: unknown,
				row: Campaign & { assignedLeadCount?: number }
			) => row.assignedLeadCount ?? 0,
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
				mb={2}
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" },
					gap: 1.5,
					alignItems: { xs: "stretch", sm: "center" },
					flexShrink: 0,
					flexWrap: { xs: "nowrap", sm: "wrap" },
					pt: 1,
				}}
			>
				<TextField
					size="small"
					placeholder="Search by campaign name"
					value={searchTerm}
					onChange={e => setSearchTerm(e.target.value)}
					sx={{ flex: 2, minWidth: { xs: "100%", sm: 180 } }}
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
				<Select
					size="small"
					value={typeFilter}
					onChange={e => setTypeFilter(e.target.value)}
					displayEmpty
					sx={{ flex: 1, minWidth: { xs: "100%", sm: 130 } }}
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
					sx={{ flex: 1, minWidth: { xs: "100%", sm: 150 } }}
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
					sx={{ flex: 1, minWidth: { xs: "100%", sm: 150 } }}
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
										: "No campaigns have been assigned to you yet."}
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
			</Menu>
		</Stack>
	);
}

export default CallerCampaigns;
