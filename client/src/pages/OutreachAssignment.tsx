import { useState, useCallback, useEffect } from "react";
import {
	Box,
	Button,
	Card,
	CardContent,
	Chip,
	Grid,
	InputAdornment,
	Stack,
	TextField,
	Typography,
	CircularProgress,
	IconButton,
	MenuItem,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Select,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import FolderOffOutlinedIcon from "@mui/icons-material/FolderOffOutlined";
import EditIcon from "@mui/icons-material/Edit";
import Menu from "@mui/material/Menu";
import { useNotification } from "../contexts/NotificationContext";
import { isAxiosError } from "axios";

import apiClient from "../config/axios";
import { OUTREACH_STAT_CONFIG, type AssignmentStatus } from "../constants";
import OutreachModal from "../component/Modals/OutreachModal";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CallerModal from "../component/Modals/CallerModal";
import type { OutreachAssignment, memberRef } from "../types";

const fmtDate = (s: string) =>
	new Date(s).toLocaleDateString("en-IN", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

const getTodayDate = new Date().toISOString().split("T")[0];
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

const OutreachAssignments = () => {
	const { showNotification } = useNotification();

	const [assignments, setAssignments] = useState<OutreachAssignment[]>([]);
	const [tableLoading, setTableLoading] = useState(true);
	const [statsLoading, setStatsLoading] = useState(true);
	const [search, setSearch] = useState("");
	const [searchTerm, setSearchTerm] = useState("");
	const [stats, setStats] = useState<Record<AssignmentStatus, number>>({
		pending: 0,
		completed: 0,
		cancelled: 0,
	});
	const [total, setTotal] = useState(0);

	const [statusFilter, setStatusFilter] = useState("");
	const [typeFilter, setTypeFilter] = useState("");
	const [startDate, setStartDate] = useState("");
	const [endDate, setEndDate] = useState("");

	const hasActiveFilters =
		!!statusFilter || !!typeFilter || !!startDate || !!endDate;

	const resetFilters = () => {
		setStatusFilter("");
		setTypeFilter("");
		setStartDate("");
		setEndDate("");
	};

	const [editModalOpen, setEditModalOpen] = useState(false);
	const [editingAssignment, setEditingAssignment] =
		useState<OutreachAssignment | null>(null);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{
			page: 0,
			pageSize: 10,
		}
	);
	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedAssignment, setSelectedAssignment] =
		useState<OutreachAssignment | null>(null);
	const [memberModal, setMemberModal] = useState<memberRef[] | null>(null);
	const openMenu = Boolean(anchorEl);

	const fetchStats = useCallback(async () => {
		try {
			setStatsLoading(true);
			const res = await apiClient.get("/api/outreach/assignments/stats");
			setStats({
				pending: res.data.pending ?? 0,
				completed: res.data.completed ?? 0,
				cancelled: res.data.cancelled ?? 0,
			});
			setTotal(res.data.total ?? 0);
		} catch (error) {
			console.error("Something went wrong in fetching stats", error);
		} finally {
			setStatsLoading(false);
		}
	}, []);

	const fetchAssignments = useCallback(async () => {
		setTableLoading(true);
		try {
			const res = await apiClient.get("/api/outreach/assignments", {
				params: {
					page: paginationModel.page + 1,
					limit: paginationModel.pageSize,
					search: search || undefined,
					status: statusFilter || undefined,
					locationType: typeFilter || undefined,
					startDate: startDate || undefined,
					endDate: endDate || undefined,
				},
			});
			setAssignments(res.data.data);
		} catch (error) {
			console.error(
				"Something went wrong in fetching outreach assignments",
				error
			);
		} finally {
			setTableLoading(false);
		}
	}, [paginationModel, search, statusFilter, typeFilter, startDate, endDate]);

	useEffect(() => {
		const timeoutId = window.setTimeout(() => {
			setSearch(searchTerm);
		}, 400);
		return () => window.clearTimeout(timeoutId);
	}, [searchTerm]);

	useEffect(() => {
		fetchStats();
	}, [fetchStats]);

	const handleMenuOpen = (
		event: React.MouseEvent<HTMLElement>,
		task: OutreachAssignment
	) => {
		setAnchorEl(event.currentTarget);
		setSelectedAssignment(task);
	};

	const handleMenuClose = () => {
		setAnchorEl(null);
		setSelectedAssignment(null);
	};

	const deleteAssignment = async () => {
		if (!selectedAssignment) return;
		setDeleteLoading(true);
		try {
			await apiClient.delete(
				`/api/outreach/assignments/${selectedAssignment._id}`
			);
			showNotification("Assignment deleted successfully", "success");
			setDeleteDialogOpen(false);
			setSelectedAssignment(null);
			fetchStats();
			fetchAssignments();
		} catch (err) {
			showNotification(getErrorMessage(err), "error");
		} finally {
			setDeleteLoading(false);
		}
	};

	const handleEditAssignment = (assignment: OutreachAssignment) => {
		setEditingAssignment(assignment);
		setEditModalOpen(true);
		handleMenuClose();
	};

	useEffect(() => {
		setPaginationModel(prev =>
			prev.page === 0 ? prev : { ...prev, page: 0 }
		);
	}, [search, statusFilter, typeFilter, startDate, endDate]);

	useEffect(() => {
		fetchAssignments();
	}, [fetchAssignments]);

	const columns: GridColDef[] = [
		{
			field: "center",
			headerName: "Center",
			flex: 1,
			minWidth: 150,
			valueGetter: (_, row) => row.location?.name ?? "",
		},
		{
			field: "location",
			headerName: "Location",
			flex: 1,
			minWidth: 150,
			valueGetter: (_, row) => row.location?.locationType ?? "",
		},
		{
			field: "executive",
			headerName: "Executive",
			flex: 1,
			minWidth: 160,
			valueGetter: (_, row) =>
				`${row.executive_details?.firstName} ${row.executive_details?.lastName ?? ""}`,
		},
		{
			field: "Reviewer",
			headerName: "Reviewer",
			flex: 1,
			minWidth: 150,
			valueGetter: (_, row) =>
				row.reviewedBy
					? `${row.reviewedBy.firstName} ${row.reviewedBy.lastName}`
					: "",
		},
		{
			field: "Reason",
			headerName: "Reason",
			flex: 1,
			minWidth: 150,
			valueGetter: (_, row) => row.reason,
		},
		{
			field: "date",
			headerName: "Visit date",
			flex: 1,
			minWidth: 110,
			valueGetter: (_, row) => fmtDate(row.date),
		},
		{
			field: "memberCount",
			headerName: "Team Members",
			flex: 0.7,
			minWidth: 120,
			renderCell: (params: GridRenderCellParams) => (
				<Button
					size="small"
					variant="text"
					onClick={event => {
						event.stopPropagation();
						setMemberModal(params.row.members);
					}}
					sx={{
						minWidth: 0,
						px: 1,
						textTransform: "none",
						fontWeight: 500,
					}}
				>
					{params.row.members?.length ?? 0}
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
					size="small"
					sx={{
						bgcolor: OUTREACH_STAT_CONFIG.find(
							s => s.label === params.row.status
						)?.darkColor,
						color: "#fff",
						fontWeight: 600,
						fontSize: 11,
						borderRadius: 1,
					}}
				/>
			),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 100,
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
		// KEY FIX: On mobile use natural flow (auto overflow, no fixed height).
		// On desktop keep the original "fill viewport" behaviour.
		<Stack
			sx={{
				// mobile: natural document flow → page scrolls
				overflow: { xs: "auto", md: "hidden" },
				height: { xs: "auto", md: "100%" },
				// give the page some breathing room on small screens
				pb: { xs: 4, md: 0 },
			}}
		>
			{/* ── Search + Create button ── */}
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
					placeholder="Search assignments..."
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
					color="primary"
					onClick={() => setEditModalOpen(true)}
					sx={{
						fontWeight: 600,
						width: { xs: "100%", sm: "auto" },
						whiteSpace: "nowrap",
					}}
				>
					Create Outreach
				</Button>
			</Box>

			{/* ── Filter row ── */}
			<Box mb={1.5} sx={{ flexShrink: 0 }}>
				{/* Desktop + tablet */}
				<Box
					sx={{
						display: "flex",
						flexDirection: "row",
						gap: 1.5,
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
						<MenuItem value="pending">
							<Typography fontSize={13}>Pending</Typography>
						</MenuItem>
						<MenuItem value="completed">
							<Typography fontSize={13}>Completed</Typography>
						</MenuItem>
						<MenuItem value="cancelled">
							<Typography fontSize={13}>Cancelled</Typography>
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
						<MenuItem value="Institute">
							<Typography fontSize={13}>Institute</Typography>
						</MenuItem>
						<MenuItem value="Shop">
							<Typography fontSize={13}>Shop</Typography>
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
							htmlInput: { max: endDate || getTodayDate },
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
							htmlInput: { min: startDate, max: getTodayDate },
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

				{/* Mobile: date pickers row */}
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
							htmlInput: { max: endDate || getTodayDate },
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
							htmlInput: { min: startDate, max: getTodayDate },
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

			{/* ── Main content area ── */}
			<Box
				sx={{
					// mobile: natural height, desktop: fill remaining space
					height: { xs: "auto", md: "100%" },
					display: "flex",
					flexDirection: "column",
					// mobile: visible, desktop: hidden (inner scroll)
					overflow: { xs: "visible", md: "hidden" },
				}}
			>
				{/* Stat cards */}
				<Grid container spacing={2} sx={{ mb: 2, flexShrink: 0 }}>
					{OUTREACH_STAT_CONFIG.map(({ label, color }) => {
						const value = stats[label] ?? 0;
						const pct =
							total > 0 ? Math.round((value / total) * 100) : 0;

						return (
							<Grid key={label} size={{ xs: 6, md: 3 }}>
								<Card
									sx={{
										height: "100%",
										"&:hover": { boxShadow: 3 },
									}}
								>
									<CardContent
										sx={{ p: 2, "&:last-child": { pb: 2 } }}
									>
										<Typography
											variant="body2"
											color="text.secondary"
											mb={0.5}
										>
											{label}
										</Typography>

										{statsLoading ? (
											<CircularProgress
												size={20}
												sx={{ my: 1 }}
											/>
										) : (
											<Typography
												variant="h4"
												fontWeight={500}
												sx={{ mt: 0.5, mb: 1 }}
											>
												{value}
											</Typography>
										)}

										<Box
											sx={{
												height: 4,
												borderRadius: 2,
												bgcolor: "action.hover",
												overflow: "hidden",
												mb: 0.5,
											}}
										>
											<Box
												sx={{
													height: "100%",
													width: `${pct}%`,
													bgcolor: color,
													borderRadius: 2,
													transition:
														"width 0.4s ease",
												}}
											/>
										</Box>
										<Typography
											variant="caption"
											color="text.secondary"
										>
											{pct}% of total
										</Typography>
									</CardContent>
								</Card>
							</Grid>
						);
					})}

					<Grid size={{ xs: 6, md: 3 }}>
						<Card sx={{ height: "100%" }}>
							<CardContent
								sx={{ p: 2, "&:last-child": { pb: 2 } }}
							>
								<Typography
									variant="body2"
									color="text.secondary"
									mb={0.5}
								>
									Total
								</Typography>

								{statsLoading ? (
									<CircularProgress
										size={20}
										sx={{ my: 1 }}
									/>
								) : (
									<Typography
										variant="h4"
										fontWeight={500}
										sx={{ mt: 0.5, mb: 1 }}
									>
										{total}
									</Typography>
								)}

								<Typography
									variant="caption"
									color="text.secondary"
									sx={{ mt: 1.5, display: "block" }}
								>
									All statuses combined
								</Typography>
							</CardContent>
						</Card>
					</Grid>
				</Grid>

				{/* ── Table section ── */}
				<Stack
					sx={{
						// mobile: fixed min-height so the table is usable; desktop: flex-fill
						flex: { xs: "none", md: 1 },
						minHeight: { xs: 400, md: 0 },
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							display: "flex",
							alignItems: { xs: "flex-start", sm: "center" },
							justifyContent: "space-between",
							flexDirection: { xs: "column", sm: "row" },
							gap: 1.5,
							mb: 1.5,
							flexShrink: 0,
						}}
					>
						<Typography variant="subtitle1" fontWeight={600}>
							All Assignments
						</Typography>
					</Box>

					<Box
						sx={{
							// mobile: fixed height so DataGrid renders properly
							// desktop: fill remaining flex space
							height: { xs: 400, md: "100%" },
							overflow: "hidden",
						}}
					>
						<DataGrid
							rows={assignments}
							columns={columns}
							getRowId={row => row._id}
							paginationModel={paginationModel}
							onPaginationModelChange={setPaginationModel}
							disableRowSelectionOnClick
							pageSizeOptions={[5, 10, 25, 50]}
							loading={tableLoading}
							autoHeight={false}
							sx={{ height: "100%" }}
							slots={{
								noRowsOverlay: () => (
									<NoRowsOverlay
										icon={FolderOffOutlinedIcon}
										primaryMessage="No assignments found"
										secondaryMessage="No outreach assignments have been added yet."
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
				</Stack>

				{/* ── Modals & Menus (unchanged) ── */}
				<OutreachModal
					open={editModalOpen}
					onClose={() => {
						setEditModalOpen(false);
						setEditingAssignment(null);
					}}
					onSuccess={() => {
						fetchStats();
						fetchAssignments();
					}}
					assignmentToEdit={editingAssignment}
				/>

				<Menu
					anchorEl={anchorEl}
					open={openMenu}
					onClose={handleMenuClose}
					transformOrigin={{ vertical: "top", horizontal: "right" }}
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
							if (selectedAssignment)
								handleEditAssignment(selectedAssignment);
						}}
					>
						<EditIcon fontSize="small" color="info" />
						Edit
					</MenuItem>

					<MenuItem
						onClick={() => {
							setDeleteDialogOpen(true);
							setAnchorEl(null);
						}}
						sx={{ color: "error.main" }}
					>
						<DeleteOutlineIcon fontSize="small" color="error" />
						Delete
					</MenuItem>
				</Menu>

				<Dialog
					open={deleteDialogOpen}
					onClose={() => {
						if (deleteLoading) return;
						setDeleteDialogOpen(false);
						setSelectedAssignment(null);
					}}
					maxWidth="xs"
					fullWidth
				>
					<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
						Delete Assignment
					</DialogTitle>

					<DialogContent>
						<Typography variant="body2" color="text.secondary">
							Are you sure you want to delete{" "}
							<Typography
								component="span"
								variant="body2"
								fontWeight={600}
								color="text.primary"
								sx={{
									display: "inline-block",
									maxWidth: 200,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
									verticalAlign: "bottom",
								}}
							>
								{selectedAssignment
									? `${selectedAssignment.location?.name ?? ""}`.trim()
									: "this assignment"}
							</Typography>
							? This action cannot be undone.
						</Typography>
					</DialogContent>

					<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
						<Button
							onClick={() => {
								setDeleteDialogOpen(false);
								setSelectedAssignment(null);
							}}
							disabled={deleteLoading}
						>
							Cancel
						</Button>
						<Button
							variant="contained"
							color="error"
							disableElevation
							disabled={deleteLoading}
							onClick={deleteAssignment}
							sx={{
								"&.Mui-disabled": {
									backgroundColor: "error.main",
									color: "white",
								},
							}}
						>
							{deleteLoading ? "Deleting..." : "Delete"}
						</Button>
					</DialogActions>
				</Dialog>

				<CallerModal
					open={Boolean(memberModal)}
					onClose={() => setMemberModal(null)}
					members={memberModal ?? []}
				/>
			</Box>
		</Stack>
	);
};

export default OutreachAssignments;
