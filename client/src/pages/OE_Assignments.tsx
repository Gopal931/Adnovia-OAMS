import { useEffect, useState } from "react";
import {
	Box,
	Chip,
	IconButton,
	Menu,
	MenuItem,
	Stack,
	Select,
	FormControl,
	InputLabel,
	TextField,
	InputAdornment,
	Button,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useNotification } from "../contexts/NotificationContext";
import apiClient from "../config/axios";
import { getErrorMessage } from "../component/common/index";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";
import { usePageFilters } from "../hooks/usePageFilters";
import CallerModal from "../component/Modals/CallerModal";
import VisitLogDialog from "../component/Modals/VisitLogDialog";
import type { Assignment, Member } from "../types/index.ts";
import { statusColors } from "../types/index.ts";

const defaultFilters = {
	search: "",
	status: "",
	startDate: "",
	endDate: "",
};

function MyAssignments() {
	const { showNotification } = useNotification();
	const { resetFilters } = usePageFilters("my-assignments", {});

	const { filters, setFilters } = usePageFilters(
		"my-assignments",
		defaultFilters
	);
	const search = filters.search ?? "";
	const status = filters.status ?? "";
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const [debouncedSearch, setDebouncedSearch] = useState(search);
	const [assignments, setAssignments] = useState<Assignment[]>([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);

	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{
			page: 0,
			pageSize: 10,
		}
	);

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedAssignment, setSelectedAssignment] =
		useState<Assignment | null>(null);

	// Members modal state
	const [membersModalOpen, setMembersModalOpen] = useState(false);
	const [members, setMembers] = useState<Member[]>([]);
	const [membersLoading, setMembersLoading] = useState(false);

	// ── Visit Log dialog state
	const [visitLogOpen, setVisitLogOpen] = useState(false);
	const [visitLogAssignment, setVisitLogAssignment] =
		useState<Assignment | null>(null);

	const menuOpen = Boolean(anchorEl);

	const hasActiveFilters =
		search !== "" || status !== "" || startDate !== "" || endDate !== "";

	const fetchAssignments = async () => {
		setLoading(true);
		try {
			const res = await apiClient.get("/api/outreach/my-assignments", {
				params: {
					page: paginationModel.page + 1,
					limit: paginationModel.pageSize,
					search: debouncedSearch.trim(),
					status,
					startDate,
					endDate,
				},
			});
			setAssignments(res.data.data ?? []);
			setTotal(res.data.pagination?.total ?? 0);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setLoading(false);
		}
	};

	const fetchMembers = async (assignmentId: string) => {
		setMembersLoading(true);
		setMembers([]);
		try {
			const res = await apiClient.get(
				`/api/outreach/my-assignments/${assignmentId}/members`
			);
			setMembers(res.data.data ?? []);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setMembersLoading(false);
		}
	};

	// Debounce search
	useEffect(() => {
		const id = window.setTimeout(() => setDebouncedSearch(search), 400);
		return () => window.clearTimeout(id);
	}, [search]);

	// Reset to page 0 on filter change
	useEffect(() => {
		setPaginationModel(prev => {
			if (prev.page === 0) return prev;
			return { ...prev, page: 0 };
		});
	}, [debouncedSearch, status, startDate, endDate]);

	useEffect(() => {
		fetchAssignments();
	}, [paginationModel, debouncedSearch, status, startDate, endDate]);

	const handleMenuOpen = (
		event: React.MouseEvent<HTMLElement>,
		assignment: Assignment
	) => {
		setAnchorEl(event.currentTarget);
		setSelectedAssignment(assignment);
	};

	const handleMenuClose = () => setAnchorEl(null);

	const handleMemberCountClick = (assignment: Assignment) => {
		if (assignment.memberCount === 0) return;
		setSelectedAssignment(assignment);
		fetchMembers(assignment._id);
		setMembersModalOpen(true);
	};

	const columns: GridColDef[] = [
		{
			field: "center",
			headerName: "Center",
			flex: 1,
			minWidth: 140,
			valueGetter: (_, row) => row.location?.name ?? "-",
		},
		{
			field: "city",
			headerName: "City",
			flex: 1,
			minWidth: 120,
			valueGetter: (_, row) => row.location?.city ?? "-",
		},
		{
			field: "locationType",
			headerName: "Type",
			flex: 1,
			minWidth: 100,
			valueGetter: (_, row) => row.location?.locationType ?? "-",
		},
		{
			field: "reviewer",
			headerName: "Reviewer",
			flex: 1,
			minWidth: 140,
			valueGetter: (_, row) =>
				row.reviewedBy
					? `${row.reviewedBy.firstName} ${row.reviewedBy.lastName}`
					: "-",
		},
		{
			field: "reason",
			headerName: "Reason",
			flex: 1,
			minWidth: 120,
		},
		{
			field: "date",
			headerName: "Visit Date",
			flex: 1,
			minWidth: 120,
			valueGetter: (_, row) =>
				row.date
					? new Date(row.date).toLocaleDateString("en-IN", {
							day: "numeric",
							month: "short",
							year: "numeric",
						})
					: "-",
		},
		{
			field: "memberCount",
			headerName: "Team Members",
			flex: 1,
			minWidth: 120,
			renderCell: (params: GridRenderCellParams) => (
				<Button
					size="small"
					variant="text"
					onClick={event => {
						event.stopPropagation();
						handleMemberCountClick(params.row);
					}}
					disabled={params.row.memberCount === 0}
					sx={{
						minWidth: 0,
						px: 1,
						textTransform: "none",
						fontWeight: 500,
					}}
				>
					{params.row.memberCount}
				</Button>
			),
		},
		{
			field: "status",
			headerName: "Status",
			flex: 1,
			minWidth: 110,
			renderCell: (params: GridRenderCellParams) => (
				<Chip
					label={params.row.status}
					color={statusColors[params.row.status] ?? "default"}
					size="small"
					sx={{ textTransform: "capitalize" }}
				/>
			),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 80,
			sortable: false,
			renderCell: (params: GridRenderCellParams) => (
				<IconButton
					size="small"
					onClick={e => handleMenuOpen(e, params.row)}
				>
					<MoreVertIcon />
				</IconButton>
			),
		},
	];

	return (
		<Stack sx={{ height: "100%", overflow: "hidden" }}>
			{/* Row 1: Search */}
			<Box sx={{ mb: 1.5, flexShrink: 0 }}>
				<TextField
					fullWidth
					size="small"
					placeholder="Search by center name or city..."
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

			{/* Row 2: Filters */}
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
					<InputLabel>All Status</InputLabel>
					<Select
						value={status}
						label="All Status"
						onChange={e => setFilters({ status: e.target.value })}
					>
						<MenuItem value="">All Status</MenuItem>
						<MenuItem value="pending">Pending</MenuItem>
						<MenuItem value="completed">Completed</MenuItem>
						<MenuItem value="cancelled">Cancelled</MenuItem>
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
					rows={assignments}
					columns={columns}
					getRowId={row => row._id}
					rowCount={total}
					paginationMode="server"
					paginationModel={paginationModel}
					onPaginationModelChange={setPaginationModel}
					disableRowSelectionOnClick
					pageSizeOptions={[5, 10, 25, 50]}
					loading={loading}
					autoHeight={false}
					sx={{ height: "100%" }}
					slots={{
						noRowsOverlay: () => (
							<NoRowsOverlay
								icon={AssignmentOutlinedIcon}
								primaryMessage="No assignments found"
								secondaryMessage={
									search
										? "No assignments match your search."
										: "You have no assignments yet."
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
						if (selectedAssignment) {
							setVisitLogAssignment(selectedAssignment);
							setVisitLogOpen(true);
						}
						handleMenuClose();
					}}
				>
					<VisibilityOutlinedIcon fontSize="small" color="action" />
					Visit Log
				</MenuItem>
			</Menu>

			{/* Members Modal */}
			<CallerModal
				open={membersModalOpen}
				onClose={() => {
					setMembersModalOpen(false);
					setMembers([]);
				}}
				members={
					membersLoading
						? []
						: members.map(m => ({
								_id: m._id,
								firstName: m.firstName,
								lastName: m.lastName,
								email: m.email,
								mobile: m.mobile,
							}))
				}
			/>

			{/* Visit Log Dialog */}
			<VisitLogDialog
				open={visitLogOpen}
				onClose={() => {
					setVisitLogOpen(false);
					setVisitLogAssignment(null);
				}}
				assignmentId={visitLogAssignment?._id ?? ""}
				prefillLocation={visitLogAssignment?.location}
				onSuccess={fetchAssignments}
			/>
		</Stack>
	);
}

export default MyAssignments;
