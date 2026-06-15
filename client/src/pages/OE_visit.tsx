import { useEffect, useState } from "react";
import {
	Box,
	Button,
	Chip,
	FormControl,
	IconButton,
	InputAdornment,
	InputLabel,
	Menu,
	MenuItem,
	Select,
	Stack,
	TextField,
	Tooltip,
	Typography,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CheckIcon from "@mui/icons-material/Check";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import DirectionsCarIcon from "@mui/icons-material/DirectionsCar";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import { useNotification } from "../contexts/NotificationContext";
import apiClient from "../config/axios";
import { getErrorMessage } from "../component/common/index";
import { usePageFilters } from "../hooks/usePageFilters";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";
import { formatDate } from "../component/common/index.ts";

// ─── Types

interface StudentsCount {
	plus2: number;
	nonMedical: number;
	commerce: number;
	arts: number;
}

interface VisitReport {
	_id: string;
	executive?: { _id: string; firstName: string; lastName: string };
	assignment?: {
		_id: string;
		centerName: string;
		reason: string;
		status: "pending" | "under_review" | "completed" | "cancelled";
	};
	location?: {
		_id: string;
		name: string;
		locationType: string;
		city?: string;
	};
	// snapshot
	locationName: string;
	city: string;
	locationType: "institute" | "shop";
	// core
	date: string;
	followUpDate?: string;
	travelKm: number;
	reasonForVisit?: string;
	outcome?: string;
	travelDetails?: string;
	remarks?: string;
	// institute
	board?: string;
	ownershipType?: string;
	contactPersonName?: string;
	contactPersonPhone?: string;
	studentsCount?: StudentsCount;
	// shop
	pointOfContact?: string;
	contactName?: string;
	contactPhone?: string;
	activityType?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const assignmentStatusColors: Record<
	string,
	"warning" | "success" | "error" | "info" | "default"
> = {
	pending: "warning",
	under_review: "info",
	completed: "success",
	cancelled: "error",
};

const assignmentStatusLabel: Record<string, string> = {
	pending: "Pending",
	under_review: "Under Review",
	completed: "Completed",
	cancelled: "Cancelled",
};

const TruncCell = ({ value }: { value?: string }) => (
	<Tooltip title={value ?? ""} placement="top">
		<Typography
			fontSize={13}
			sx={{
				overflow: "hidden",
				textOverflow: "ellipsis",
				whiteSpace: "nowrap",
				maxWidth: "100%",
			}}
		>
			{value || "-"}
		</Typography>
	</Tooltip>
);

const defaultFilters = {
	search: "",
	status: "",
	outcome: "",
	locationType: "",
	startDate: "",
	endDate: "",
};

// ─── Component ────────────────────────────────────────────────────────────────

function MyVisits() {
	const { showNotification } = useNotification();
	const { filters, setFilters, resetFilters } = usePageFilters(
		"my-visits",
		defaultFilters
	);

	const search = filters.search ?? "";
	const status = filters.status ?? "";
	const outcome = filters.outcome ?? "";
	const locationType = filters.locationType ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const [debouncedSearch, setDebouncedSearch] = useState(search);
	const [visits, setVisits] = useState<VisitReport[]>([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);

	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{ page: 0, pageSize: 10 }
	);

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedVisit, setSelectedVisit] = useState<VisitReport | null>(
		null
	);
	const menuOpen = Boolean(anchorEl);

	const hasActiveFilters =
		search !== "" ||
		status !== "" ||
		outcome !== "" ||
		locationType !== "" ||
		startDate !== "" ||
		endDate !== "";

	// ── Debounce search ───────────────────────────────────────────────────
	useEffect(() => {
		const id = window.setTimeout(() => setDebouncedSearch(search), 400);
		return () => window.clearTimeout(id);
	}, [search]);

	// ── Reset page on filter change ───────────────────────────────────────
	useEffect(() => {
		setPaginationModel(prev =>
			prev.page === 0 ? prev : { ...prev, page: 0 }
		);
	}, [debouncedSearch, status, outcome, locationType, startDate, endDate]);

	// ── Fetch ─────────────────────────────────────────────────────────────
	const fetchVisits = async () => {
		setLoading(true);
		try {
			const res = await apiClient.get("/api/outreach/visit-reports", {
				params: {
					page: paginationModel.page + 1,
					pageSize: paginationModel.pageSize,
					search: debouncedSearch.trim(),
					status,
					outcome,
					locationType,
					startDate,
					endDate,
				},
			});
			setVisits(res.data.visits ?? []);
			setTotal(res.data.total ?? 0);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchVisits();
	}, [
		paginationModel,
		debouncedSearch,
		status,
		outcome,
		locationType,
		startDate,
		endDate,
	]);

	// ── Menu helpers ──────────────────────────────────────────────────────
	const handleMenuOpen = (
		e: React.MouseEvent<HTMLElement>,
		visit: VisitReport
	) => {
		setAnchorEl(e.currentTarget);
		setSelectedVisit(visit);
	};
	const handleMenuClose = () => setAnchorEl(null);

	// ── Action stubs — wire up your modals here ───────────────────────────
	const handleView = (visit: VisitReport) => {
		console.log("View", visit);
		// e.g. setViewVisit(visit); setViewOpen(true);
	};

	const handleEdit = (visit: VisitReport) => {
		console.log("Edit", visit);
		// e.g. setEditVisit(visit); setEditOpen(true);
	};

	const handleApprove = async (visit: VisitReport) => {
		try {
			await apiClient.patch(
				`/api/outreach/my-assignments/${visit.assignment?._id}/approve`
			);
			showNotification("Visit approved successfully", "success");
			fetchVisits();
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		}
	};

	// ── Columns ───────────────────────────────────────────────────────────
	const columns: GridColDef[] = [
		{
			field: "date",
			headerName: "Date",
			width: 115,
			valueGetter: (_, row) => formatDate(row.date),
		},
		{
			field: "locationName",
			headerName: "Location",
			flex: 1.2,
			minWidth: 160,
			renderCell: (params: GridRenderCellParams<VisitReport>) => (
				<Box>
					<Typography fontSize={13} fontWeight={500} lineHeight={1.4}>
						{params.row.locationName ??
							params.row.location?.name ??
							"-"}
					</Typography>
					<Typography
						fontSize={11}
						color="text.secondary"
						lineHeight={1.4}
						sx={{ textTransform: "capitalize" }}
					>
						{params.row.locationType ?? ""}
					</Typography>
				</Box>
			),
		},
		{
			field: "city",
			headerName: "City",
			width: 110,
			valueGetter: (_, row) => row.city ?? "-",
		},
		{
			field: "outcome",
			headerName: "Outcome",
			flex: 1,
			minWidth: 160,
			renderCell: (params: GridRenderCellParams<VisitReport>) => (
				<Box
					sx={{
						px: 1.5,
						py: 0.4,
						borderRadius: "20px",
						border: "1px solid",
						borderColor: "divider",
						fontSize: 12,
						display: "inline-flex",
						alignItems: "center",
					}}
				>
					{params.row.outcome ?? "-"}
				</Box>
			),
		},
		{
			field: "travelKm",
			headerName: "Travel (km)",
			width: 110,
			renderCell: (params: GridRenderCellParams<VisitReport>) => (
				<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
					<DirectionsCarIcon
						sx={{ fontSize: 14, color: "text.secondary" }}
					/>
					<Typography fontSize={13}>
						{params.row.travelKm ?? 0} km
					</Typography>
				</Box>
			),
		},
		{
			field: "reasonForVisit",
			headerName: "Reason",
			flex: 1,
			minWidth: 140,
			renderCell: (params: GridRenderCellParams<VisitReport>) => (
				<TruncCell value={params.row.reasonForVisit} />
			),
		},
		// ── Institute-specific ────────────────────────────────────────────
		{
			field: "contactPersonName",
			headerName: "Contact Person",
			flex: 1,
			minWidth: 150,
			renderCell: (params: GridRenderCellParams<VisitReport>) => {
				if (params.row.locationType !== "institute")
					return (
						<Typography fontSize={13} color="text.disabled">
							—
						</Typography>
					);
				return (
					<Box>
						<Typography
							fontSize={13}
							fontWeight={500}
							lineHeight={1.4}
						>
							{params.row.contactPersonName ?? "-"}
						</Typography>
						{params.row.contactPersonPhone && (
							<Typography
								fontSize={11}
								color="text.secondary"
								lineHeight={1.4}
							>
								{params.row.contactPersonPhone}
							</Typography>
						)}
					</Box>
				);
			},
		},
		// ── Assignment ────────────────────────────────────────────────────
		{
			field: "assignment.reason",
			headerName: "Assignment Reason",
			flex: 1,
			minWidth: 160,
			valueGetter: (_, row) => row.assignment?.reason ?? "-",
		},
		{
			field: "assignment.status",
			headerName: "Assignment Status",
			width: 150,
			renderCell: (params: GridRenderCellParams<VisitReport>) => {
				const s = params.row.assignment?.status;
				if (!s)
					return (
						<Typography fontSize={13} color="text.disabled">
							-
						</Typography>
					);
				return (
					<Chip
						label={assignmentStatusLabel[s] ?? s}
						color={assignmentStatusColors[s] ?? "default"}
						size="small"
						sx={{ fontWeight: 500, fontSize: 11 }}
					/>
				);
			},
		},
		// ── Actions ───────────────────────────────────────────────────────
		{
			field: "actions",
			headerName: "Actions",
			width: 110,
			sortable: false,
			renderCell: (params: GridRenderCellParams<VisitReport>) => (
				<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
					{params.row.assignment?.status === "pending" && (
						<Tooltip title="Approve">
							<IconButton
								size="small"
								onClick={e => {
									e.stopPropagation();
									handleApprove(params.row);
								}}
								sx={{ color: "success.main" }}
							>
								<CheckIcon fontSize="small" />
							</IconButton>
						</Tooltip>
					)}

					<IconButton
						size="small"
						onClick={e => {
							e.stopPropagation();
							handleMenuOpen(e, params.row);
						}}
					>
						<MoreVertIcon fontSize="small" />
					</IconButton>
				</Box>
			),
		},
	];

	// ── Render
	return (
		<Stack sx={{ height: "100%", overflow: "hidden" }}>
			{/* Row 1 — Search */}
			<Box sx={{ mb: 1.5, flexShrink: 0 }}>
				<TextField
					fullWidth
					size="small"
					placeholder="Search location / city / contact name / phone..."
					value={search}
					onChange={e => setFilters({ search: e.target.value })}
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

			{/* Row 2 — Filters */}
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
				<FormControl size="small" fullWidth>
					<InputLabel>All Statuses</InputLabel>
					<Select
						value={status}
						label="All Statuses"
						onChange={e => setFilters({ status: e.target.value })}
					>
						<MenuItem value="">All Statuses</MenuItem>
						<MenuItem value="pending">Pending</MenuItem>
						<MenuItem value="under_review">Under Review</MenuItem>
						<MenuItem value="completed">Completed</MenuItem>
						<MenuItem value="cancelled">Cancelled</MenuItem>
					</Select>
				</FormControl>

				<FormControl size="small" fullWidth>
					<InputLabel>All Outcomes</InputLabel>
					<Select
						value={outcome}
						label="All Outcomes"
						onChange={e => setFilters({ outcome: e.target.value })}
					>
						<MenuItem value="">All Outcomes</MenuItem>
						<MenuItem value="Test conducted">
							Test Conducted
						</MenuItem>
						<MenuItem value="Ready for presentation">
							Ready for Presentation
						</MenuItem>
						<MenuItem value="Revisit required">
							Revisit Required
						</MenuItem>
						<MenuItem value="Registered as AA">
							Registered as AA
						</MenuItem>
						<MenuItem value="Drop">Drop</MenuItem>
					</Select>
				</FormControl>

				<FormControl size="small" fullWidth>
					<InputLabel>All Types</InputLabel>
					<Select
						value={locationType}
						label="All Types"
						onChange={e =>
							setFilters({ locationType: e.target.value })
						}
					>
						<MenuItem value="">All Types</MenuItem>
						<MenuItem value="institute">Institute</MenuItem>
						<MenuItem value="shop">Shop</MenuItem>
					</Select>
				</FormControl>

				<TextField
					fullWidth
					size="small"
					type="date"
					label="From Date"
					value={startDate}
					onChange={e => setFilters({ startDate: e.target.value })}
					slotProps={{ inputLabel: { shrink: true } }}
				/>

				<TextField
					fullWidth
					size="small"
					type="date"
					label="To Date"
					value={endDate}
					onChange={e => setFilters({ endDate: e.target.value })}
					slotProps={{ inputLabel: { shrink: true } }}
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

			{/* Table */}
			<Box
				sx={{
					flex: 1,
					overflow: "hidden",
					minHeight: 0,
					height: "100%",
				}}
			>
				<DataGrid
					rows={visits}
					columns={columns}
					getRowId={row => row._id}
					rowCount={total}
					paginationMode="server"
					paginationModel={paginationModel}
					onPaginationModelChange={setPaginationModel}
					disableRowSelectionOnClick
					pageSizeOptions={[5, 10, 25, 50]}
					loading={loading}
					getRowHeight={() => "auto"}
					autoHeight={false}
					sx={{
						height: "100%",
						"& .MuiDataGrid-cell": {
							alignItems: "center",
							py: 0.75,
						},
					}}
					slots={{
						noRowsOverlay: () => (
							<NoRowsOverlay
								icon={AssignmentOutlinedIcon}
								primaryMessage="No visit reports found"
								secondaryMessage={
									search
										? "No visits match your search."
										: "No visit reports have been submitted yet."
								}
							/>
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

			{/* Actions Menu */}
			<Menu
				anchorEl={anchorEl}
				open={menuOpen}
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
						if (selectedVisit) handleView(selectedVisit);
						handleMenuClose();
					}}
				>
					<VisibilityOutlinedIcon fontSize="small" color="action" />
					View
				</MenuItem>
				<MenuItem
					onClick={() => {
						if (selectedVisit) handleEdit(selectedVisit);
						handleMenuClose();
					}}
				>
					<EditIcon fontSize="small" color="info" />
					Edit
				</MenuItem>
				{selectedVisit?.assignment?.status === "pending" && (
					<MenuItem
						onClick={() => {
							if (selectedVisit) handleApprove(selectedVisit);
							handleMenuClose();
						}}
						sx={{ color: "success.main" }}
					>
						<CheckIcon fontSize="small" color="success" />
						Approve
					</MenuItem>
				)}
			</Menu>
		</Stack>
	);
}

export default MyVisits;
