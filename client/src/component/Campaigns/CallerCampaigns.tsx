import { useState } from "react";
import {
	Box,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	TextField,
	Tooltip,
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

import type { Campaign } from "../../types/index";
import { useNavigate } from "react-router-dom";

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
}

const formatDate = (value?: string) => {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return new Intl.DateTimeFormat("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
};

function CallerCampaigns({
	campaigns,
	loading,
	totalCampaigns,
	searchTerm,
	setSearchTerm,
	paginationModel,
	setPaginationModel,
}: CallerCampaignsProps) {
	const navigate = useNavigate();

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
		null
	);

	const open = Boolean(anchorEl);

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
					justifyContent: "space-between",
					alignItems: { xs: "stretch", sm: "center" },
					gap: 2,
					flexShrink: 0,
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
				transformOrigin={{
					vertical: "top",
					horizontal: "right",
				}}
				slotProps={{
					paper: {
						elevation: 3,
						sx: {
							"& .MuiMenuItem-root": {
								fontSize: 14,
								gap: 1.5,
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
					<PeopleAltOutlinedIcon fontSize="small" color="primary" />
					View
				</MenuItem>
			</Menu>
		</Stack>
	);
}

export default CallerCampaigns;
