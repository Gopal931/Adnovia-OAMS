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
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";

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
		setSelectedUser(null);
	};

	const deleteUser = async (id: string) => {
		if (!confirm("Delete this user?")) return;

		try {
			await apiClient.delete(`/api/users/delete-user/${id}`);
			showNotification("User deleted successfully", "success");
			fetchUsers();
		} catch (err) {
			showNotification(getErrorMessage(err), "error");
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
			valueGetter: (_, row) => `${row.firstName} ${row.lastName ?? ""}`,
		},
		{
			field: "email",
			headerName: "Email",
			flex: 1,
		},
		{
			field: "mobile",
			headerName: "Mobile",
			flex: 1,
			valueGetter: (_, row) => `${row.countryCode} ${row.mobile}`,
		},
		{
			field: "role",
			headerName: "Role",
			flex: 1,
			valueGetter: (_, row) => roleReturn(row.role),
		},
		{
			field: "status",
			headerName: "Status",
			flex: 1,
			renderCell: (params: GridRenderCellParams) => (
				<Chip
					label={params.row.status === 1 ? "Active" : "Inactive"}
					color={params.row.status === 1 ? "success" : "default"}
					size="small"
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
		<Box>
			<Box
				mb={2}
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" }, // stack on mobile
					justifyContent: "space-between",
					alignItems: { xs: "stretch", sm: "center" },
					gap: 2,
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

			<Box height={600}>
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
						if (selectedUser) handleEditUser(selectedUser);
					}}
				>
					Edit
				</MenuItem>

				<MenuItem
					onClick={() => {
						if (selectedUser)
							toggleStatus(selectedUser._id, selectedUser.status);
						handleMenuClose();
					}}
				>
					{selectedUser?.status === 1 ? "Disable" : "Enable"}
				</MenuItem>

				<MenuItem
					onClick={() => {
						if (selectedUser) deleteUser(selectedUser._id);
						handleMenuClose();
					}}
				>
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
		</Box>
	);
}

export default Users;
