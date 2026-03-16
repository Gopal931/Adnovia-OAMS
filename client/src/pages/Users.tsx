// import { useEffect, useState } from "react";
// import {
// 	Box,
// 	Paper,
// 	Table,
// 	TableBody,
// 	TableCell,
// 	TableContainer,
// 	TableHead,
// 	TableRow,
// 	Chip,
// 	IconButton,
// 	CircularProgress,
// 	TablePagination,
// 	Menu,
// 	MenuItem,
// 	TableSortLabel,
// } from "@mui/material";
// import { rolesValuesNumToStr } from "../constants";
// import { useNotification } from "../contexts/NotificationContext";
// import { isAxiosError } from "axios";
// import CreateUserModal from "../component/Modals/userCreateModal";

// import MoreVertIcon from "@mui/icons-material/MoreVert";

// import type { User } from "../types";
// import apiClient from "../config/axios";

// type SortField = "name" | "email" | "mobile" | "role" | "status";
// type SortOrder = "asc" | "desc";

// function Users() {
// 	const { showNotification } = useNotification();
// 	const [users, setUsers] = useState<User[]>([]);
// 	const [loading, setLoading] = useState(true);

// 	const [page, setPage] = useState(0);
// 	const [rowsPerPage, setRowsPerPage] = useState(10);
// 	const [totalUsers, setTotalUsers] = useState(0);

// 	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
// 	const [selectedUser, setSelectedUser] = useState<User | null>(null);
// 	const [editModalOpen, setEditModalOpen] = useState(false);
// 	const [editingUser, setEditingUser] = useState<User | null>(null);
// 	const [sortBy, setSortBy] = useState<SortField>("name");
// 	const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

// 	const open = Boolean(anchorEl);

// 	const getErrorMessage = (error: unknown) => {
// 		if (isAxiosError(error)) {
// 			return (
// 				error.response?.data?.message ||
// 				error.response?.data?.error ||
// 				error.message ||
// 				"Something went wrong"
// 			);
// 		}

// 		return "Something went wrong. Please try again.";
// 	};

// 	const fetchUsers = async () => {
// 		setLoading(true);

// 		try {
// 			const res = await apiClient.get("/api/users/get-users", {
// 				params: {
// 					page: page + 1,
// 					limit: rowsPerPage,
// 				},
// 			});

// 			setUsers(res.data.data);
// 			setTotalUsers(res.data.pagination.total);
// 		} catch (err) {
// 			console.error(err);
// 			showNotification(getErrorMessage(err), "error");
// 		} finally {
// 			setLoading(false);
// 		}
// 	};

// 	useEffect(() => {
// 		fetchUsers();
// 	}, [page, rowsPerPage]);

// 	const handleMenuOpen = (
// 		event: React.MouseEvent<HTMLElement>,
// 		user: User
// 	) => {
// 		setAnchorEl(event.currentTarget);
// 		setSelectedUser(user);
// 	};

// 	const handleMenuClose = () => {
// 		setAnchorEl(null);
// 		setSelectedUser(null);
// 	};

// 	const roleReturn = (role: number) => {
// 		return rolesValuesNumToStr[role as keyof typeof rolesValuesNumToStr];
// 	};

// 	const getSortableValue = (user: User, field: SortField) => {
// 		switch (field) {
// 			case "name":
// 				return `${user.firstName} ${user.lastName ?? ""}`
// 					.trim()
// 					.toLowerCase();
// 			case "email":
// 				return user.email.toLowerCase();
// 			case "mobile":
// 				return `${user.countryCode} ${user.mobile}`.toLowerCase();
// 			case "role":
// 				return roleReturn(user.role).toLowerCase();
// 			case "status":
// 				return user.status;
// 			default:
// 				return "";
// 		}
// 	};

// 	const handleSort = (field: SortField) => {
// 		if (sortBy === field) {
// 			setSortOrder(prev => (prev === "asc" ? "desc" : "asc"));
// 			return;
// 		}

// 		setSortBy(field);
// 		setSortOrder("asc");
// 	};

// 	const sortedUsers = [...users].sort((a, b) => {
// 		const aValue = getSortableValue(a, sortBy);
// 		const bValue = getSortableValue(b, sortBy);

// 		if (aValue < bValue) {
// 			return sortOrder === "asc" ? -1 : 1;
// 		}

// 		if (aValue > bValue) {
// 			return sortOrder === "asc" ? 1 : -1;
// 		}

// 		return 0;
// 	});

// 	const deleteUser = async (id: string) => {
// 		if (!confirm("Delete this user?")) return;

// 		try {
// 			await apiClient.delete(`/api/users/delete-user/${id}`);
// 			showNotification("User deleted successfully", "success");
// 			fetchUsers();
// 		} catch (err) {
// 			console.error(err);
// 			showNotification(getErrorMessage(err), "error");
// 		}
// 	};

// 	const toggleStatus = async (id: string, status: number) => {
// 		try {
// 			await apiClient.patch(`/api/users/${id}/status`, {
// 				status: status === 1 ? 0 : 1,
// 			});

// 			showNotification("User status updated successfully", "success");
// 			fetchUsers();
// 		} catch (err) {
// 			console.error(err);
// 			showNotification(getErrorMessage(err), "error");
// 		}
// 	};

// 	const handleEditUser = (user: User) => {
// 		setEditingUser(user);
// 		setEditModalOpen(true);
// 		handleMenuClose();
// 	};

// 	const handleChangePage = (_event: unknown, newPage: number) => {
// 		setPage(newPage);
// 	};

// 	const handleChangeRowsPerPage = (
// 		event: React.ChangeEvent<HTMLInputElement>
// 	) => {
// 		setRowsPerPage(parseInt(event.target.value, 10));
// 		setPage(0);
// 	};

// 	if (loading) {
// 		return (
// 			<Box display="flex" justifyContent="center" mt={5}>
// 				<CircularProgress />
// 			</Box>
// 		);
// 	}

// 	return (
// 		<Box>
// 			<Paper>
// 				<TableContainer>
// 					<Table>
// 						<TableHead>
// 							<TableRow>
// 								<TableCell
// 									sortDirection={
// 										sortBy === "name" ? sortOrder : false
// 									}
// 								>
// 									<TableSortLabel
// 										active={sortBy === "name"}
// 										direction={
// 											sortBy === "name"
// 												? sortOrder
// 												: "asc"
// 										}
// 										onClick={() => handleSort("name")}
// 									>
// 										Name
// 									</TableSortLabel>
// 								</TableCell>
// 								<TableCell
// 									sortDirection={
// 										sortBy === "email" ? sortOrder : false
// 									}
// 								>
// 									<TableSortLabel
// 										active={sortBy === "email"}
// 										direction={
// 											sortBy === "email"
// 												? sortOrder
// 												: "asc"
// 										}
// 										onClick={() => handleSort("email")}
// 									>
// 										Email
// 									</TableSortLabel>
// 								</TableCell>
// 								<TableCell
// 									sortDirection={
// 										sortBy === "mobile" ? sortOrder : false
// 									}
// 								>
// 									<TableSortLabel
// 										active={sortBy === "mobile"}
// 										direction={
// 											sortBy === "mobile"
// 												? sortOrder
// 												: "asc"
// 										}
// 										onClick={() => handleSort("mobile")}
// 									>
// 										Mobile
// 									</TableSortLabel>
// 								</TableCell>
// 								<TableCell
// 									sortDirection={
// 										sortBy === "role" ? sortOrder : false
// 									}
// 								>
// 									<TableSortLabel
// 										active={sortBy === "role"}
// 										direction={
// 											sortBy === "role"
// 												? sortOrder
// 												: "asc"
// 										}
// 										onClick={() => handleSort("role")}
// 									>
// 										Role
// 									</TableSortLabel>
// 								</TableCell>
// 								<TableCell
// 									sortDirection={
// 										sortBy === "status" ? sortOrder : false
// 									}
// 								>
// 									<TableSortLabel
// 										active={sortBy === "status"}
// 										direction={
// 											sortBy === "status"
// 												? sortOrder
// 												: "asc"
// 										}
// 										onClick={() => handleSort("status")}
// 									>
// 										Status
// 									</TableSortLabel>
// 								</TableCell>
// 								<TableCell align="center">Actions</TableCell>
// 							</TableRow>
// 						</TableHead>

// 						<TableBody>
// 							{sortedUsers.map(user => (
// 								<TableRow key={user._id} hover>
// 									<TableCell>
// 										{user.firstName} {user.lastName}
// 									</TableCell>

// 									<TableCell>{user.email}</TableCell>

// 									<TableCell>
// 										{user.countryCode} {user.mobile}
// 									</TableCell>

// 									<TableCell>
// 										{roleReturn(user.role)}
// 									</TableCell>

// 									<TableCell>
// 										<Chip
// 											label={
// 												user.status === 1
// 													? "Active"
// 													: "Inactive"
// 											}
// 											color={
// 												user.status === 1
// 													? "success"
// 													: "default"
// 											}
// 											size="small"
// 										/>
// 									</TableCell>

// 									<TableCell align="center">
// 										<IconButton
// 											size="small"
// 											onClick={e =>
// 												handleMenuOpen(e, user)
// 											}
// 										>
// 											<MoreVertIcon />
// 										</IconButton>
// 									</TableCell>
// 								</TableRow>
// 							))}

// 							{users.length === 0 && (
// 								<TableRow>
// 									<TableCell colSpan={6} align="center">
// 										No users found
// 									</TableCell>
// 								</TableRow>
// 							)}
// 						</TableBody>
// 					</Table>
// 				</TableContainer>

// 				<TablePagination
// 					component="div"
// 					count={totalUsers}
// 					page={page}
// 					onPageChange={handleChangePage}
// 					rowsPerPage={rowsPerPage}
// 					onRowsPerPageChange={handleChangeRowsPerPage}
// 					rowsPerPageOptions={[5, 10, 25, 50]}
// 				/>
// 			</Paper>

// 			<Menu anchorEl={anchorEl} open={open} onClose={handleMenuClose}>
// 				<MenuItem
// 					onClick={() => {
// 						if (selectedUser) handleEditUser(selectedUser);
// 					}}
// 				>
// 					Edit
// 				</MenuItem>

// 				<MenuItem
// 					onClick={() => {
// 						if (selectedUser)
// 							toggleStatus(selectedUser._id, selectedUser.status);
// 						handleMenuClose();
// 					}}
// 				>
// 					{selectedUser?.status === 1 ? "Disable" : "Enable"}
// 				</MenuItem>

// 				<MenuItem
// 					onClick={() => {
// 						if (selectedUser) deleteUser(selectedUser._id);
// 						handleMenuClose();
// 					}}
// 				>
// 					Delete
// 				</MenuItem>
// 			</Menu>

// 			<CreateUserModal
// 				open={editModalOpen}
// 				onClose={() => {
// 					setEditModalOpen(false);
// 					setEditingUser(null);
// 				}}
// 				onSuccess={fetchUsers}
// 				userToEdit={editingUser}
// 			/>
// 		</Box>
// 	);
// }

// export default Users;
import { useEffect, useState } from "react";
import {
	Box,
	Chip,
	IconButton,
	InputAdornment,
	Menu,
	MenuItem,
	TextField,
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
			<Box mb={2}>
				<TextField
					fullWidth
					size="small"
					placeholder="Search by name, email, or mobile number"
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
