import { useEffect, useState } from "react";
import {
	Box,
	Chip,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	TextField,
	Button,
	Stack,
	DialogTitle,
	DialogActions,
	Dialog,
	DialogContent,
	Typography,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

import { rolesValuesNumToStr } from "../constants";
import { useNotification } from "../contexts/NotificationContext";
import { isAxiosError } from "axios";
import CreateUserModal from "../component/Modals/userCreateModal";
import apiClient from "../config/axios";
import type { User } from "../types";

function Users() {
	const { showNotification } = useNotification();

	const [users, setUsers] = useState<User[]>([]);
	const [loading, setLoading] = useState(true);
	const [totalUsers, setTotalUsers] = useState(0);
	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{
			page: 0,
			pageSize: 10,
		}
	);

	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const [selectedUser, setSelectedUser] = useState<User | null>(null);

	const [editModalOpen, setEditModalOpen] = useState(false);
	const [editingUser, setEditingUser] = useState<User | null>(null);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);

	const open = Boolean(anchorEl);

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

	const fetchUsers = async () => {
		setLoading(true);

		try {
			const res = await apiClient.get("/api/users/get-users", {
				params: {
					page: paginationModel.page + 1,
					limit: paginationModel.pageSize,
					search: debouncedSearchTerm.trim(),
				},
			});

			setUsers(res.data.data);
			setTotalUsers(res.data.pagination.total);
		} catch (err) {
			showNotification(getErrorMessage(err), "error");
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
		fetchUsers();
	}, [paginationModel, debouncedSearchTerm]);

	const roleReturn = (role: number) =>
		rolesValuesNumToStr[role as keyof typeof rolesValuesNumToStr];

	const handleMenuOpen = (
		event: React.MouseEvent<HTMLElement>,
		user: User
	) => {
		setAnchorEl(event.currentTarget);
		setSelectedUser(user);
	};

	const handleMenuClose = () => {
		setAnchorEl(null);
		// setSelectedUser(null);
	};

	const deleteUser = async () => {
		if (!selectedUser) return;

		setDeleteLoading(true);
		try {
			await apiClient.delete(
				`/api/users/delete-user/${selectedUser._id}`
			);
			showNotification("User deleted successfully", "success");
			setDeleteDialogOpen(false);
			setSelectedUser(null);
			fetchUsers();
		} catch (err) {
			showNotification(getErrorMessage(err), "error");
		} finally {
			setDeleteLoading(false);
		}
	};

	const toggleStatus = async (id: string, status: number) => {
		try {
			await apiClient.patch(`/api/users/${id}/status`, {
				status: status === 1 ? 0 : 1,
			});

			showNotification("User status updated", "success");
			fetchUsers();
		} catch (err) {
			showNotification(getErrorMessage(err), "error");
		}
	};

	const handleEditUser = (user: User) => {
		setEditingUser(user);
		setEditModalOpen(true);
		handleMenuClose();
	};

	const columns: GridColDef[] = [
		{
			field: "name",
			headerName: "Name",
			flex: 1,
			minWidth: 140,
			valueGetter: (_, row) => `${row.firstName} ${row.lastName ?? ""}`,
		},
		{
			field: "email",
			headerName: "Email",
			flex: 1,
			minWidth: 180,
		},
		{
			field: "mobile",
			headerName: "Mobile",
			flex: 1,
			minWidth: 130,
			valueGetter: (_, row) => `${row.countryCode} ${row.mobile}`,
		},
		{
			field: "role",
			headerName: "Role",
			flex: 1,
			minWidth: 100,
			valueGetter: (_, row) => roleReturn(row.role),
		},
		{
			field: "status",
			headerName: "Status",
			flex: 1,
			minWidth: 100,
			renderCell: (params: GridRenderCellParams) => (
				<Chip
					label={params.row.status === 1 ? "Enable" : "Disable"}
					color={params.row.status === 1 ? "success" : "default"}
					size="small"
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
		<Stack sx={{ height: "100%", overflow: "hidden" }}>
			<Box
				mb={2}
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" }, // stack on mobile
					justifyContent: "space-between",
					alignItems: { xs: "stretch", sm: "center" },
					gap: 2,
					flexShrink: 0,
				}}
			>
				<TextField
					fullWidth
					size="small"
					placeholder="Search user by name, email, or mobile number"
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
					onClick={() => setEditModalOpen(true)}
					sx={{
						width: { xs: "100%", sm: "auto" }, // full width on mobile
						whiteSpace: "nowrap",
					}}
				>
					Create User
				</Button>
			</Box>

			<Box
				sx={{
					flex: 1,
					overflow: "hidden",
					minHeight: 0,
					height: "100%",
				}}
			>
				<DataGrid
					rows={users}
					columns={columns}
					getRowId={row => row._id}
					rowCount={totalUsers}
					paginationMode="server"
					paginationModel={paginationModel}
					onPaginationModelChange={setPaginationModel}
					pageSizeOptions={[5, 10, 25, 50]}
					loading={loading}
					autoHeight={false}
					sx={{
						height: "100%",
					}}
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
									<PersonOffOutlinedIcon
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
									No users found
								</Typography>
								<Typography
									variant="caption"
									color="text.disabled"
								>
									{searchTerm
										? "No users match your search criteria."
										: "No users have been added yet."}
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
						if (selectedUser) handleEditUser(selectedUser);
					}}
				>
					<EditIcon fontSize="small" color="info" />
					Edit
				</MenuItem>

				<MenuItem
					onClick={() => {
						if (selectedUser)
							toggleStatus(selectedUser._id, selectedUser.status);
						handleMenuClose();
					}}
					sx={{
						color:
							selectedUser?.status === 1
								? "error.main"
								: "success.main",
					}}
				>
					{selectedUser?.status === 1 ? (
						<PersonOffOutlinedIcon fontSize="small" color="error" />
					) : (
						<PersonOutlinedIcon fontSize="small" color="success" />
					)}
					{selectedUser?.status === 1 ? "Disable" : "Enable"}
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

			<CreateUserModal
				open={editModalOpen}
				onClose={() => {
					setEditModalOpen(false);
					setEditingUser(null);
				}}
				onSuccess={fetchUsers}
				userToEdit={editingUser}
			/>
			<Dialog
				open={deleteDialogOpen}
				onClose={() => {
					if (deleteLoading) return;
					setDeleteDialogOpen(false);
					setSelectedUser(null);
				}}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
					Delete User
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
							{selectedUser
								? `${selectedUser.firstName} ${selectedUser.lastName ?? ""}`.trim()
								: "this user"}
						</Typography>
						? This action cannot be undone.
					</Typography>
				</DialogContent>

				<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
					<Button
						onClick={() => {
							setDeleteDialogOpen(false);
							setSelectedUser(null);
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
						onClick={deleteUser}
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
		</Stack>
	);
}

export default Users;
