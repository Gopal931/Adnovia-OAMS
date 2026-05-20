import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
	Box,
	Button,
	Chip,
	InputAdornment,
	MenuItem,
	Select,
	type SelectChangeEvent,
	Stack,
	TextField,
	Typography,
	CircularProgress,
	Checkbox,
	Divider,
	IconButton,
	SwipeableDrawer,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridRowSelectionModel,
} from "@mui/x-data-grid";
import SearchIcon from "@mui/icons-material/Search";
import { removeClearingFlag, isClearingPending } from "../utils/uploadCleanup";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";
import LeadUploadModal from "../component/Modals/LeadUploadModal";
import apiClient from "../config/axios";
import { useNotification } from "../contexts/NotificationContext";
import { getLeadsByCampaign } from "../utils/db";
import { useAuth } from "../contexts/AuthContext";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { usePageFilters } from "../hooks/usePageFilters";
import {
	formatDate,
	getErrorMessage,
	getTodayDate,
} from "../component/common/index";
import type { Lead, Campaign } from "../types/index";
import CampaignListModal from "../component/Modals/CampaignListModal";
import CloseIcon from "@mui/icons-material/Close";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import Menu from "@mui/material/Menu";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import MoveToCampaignModal from "../component/Modals/MoveToCampaignModal";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import CallIcon from "@mui/icons-material/Call";
import HistoryIcon from "@mui/icons-material/History";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { useNavigate } from "react-router-dom";

const GLOBAL_KEY = "global";
const defaultLeadFilters = {
	search: "",
	assigned: "",
	campaignFilter: [] as string[],
	startDate: "",
	endDate: "",
};
const getEmptySelection = (): GridRowSelectionModel => ({
	type: "include",
	ids: new Set(),
});
type DeleteAction = "remove-from-campaigns" | "delete-globally";
function AllLeadsPage() {
	const { showNotification } = useNotification();
	const { user } = useAuth();
	const navigate = useNavigate();
	const userId = user?._id ?? "";
	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

	const [uploadModalOpen, setUploadModalOpen] = useState(false);
	const [leads, setLeads] = useState<Lead[]>([]);
	const [total, setTotal] = useState(0);
	const [isLoading, setIsLoading] = useState(false);

	const { filters, setFilters, resetFilters } = usePageFilters(
		"allLeads",
		defaultLeadFilters
	);

	const search = filters.search ?? "";
	const assigned = filters.assigned ?? "";
	const campaignFilter: string[] = Array.isArray(filters.campaignFilter)
		? filters.campaignFilter
		: [];
	const startDate = filters.startDate ?? "";
	const endDate = filters.endDate ?? "";

	const [debouncedSearch, setDebouncedSearch] = useState(search);
	const [paginationModel, setPaginationModel] = useState({
		page: 0,
		pageSize: 10,
	});

	const [campaigns, setCampaigns] = useState<Campaign[]>([]);
	const [hasPendingUpload, setHasPendingUpload] = useState<boolean | null>(
		null
	);

	const [campaignPage, setCampaignPage] = useState(1);
	const [hasMoreCampaigns, setHasMoreCampaigns] = useState(true);
	const [isFetchingMore, setIsFetchingMore] = useState(false);
	const [campaignModalOpen, setCampaignModalOpen] = useState(false);
	const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
	const [selectedRows, setSelectedRows] =
		useState<GridRowSelectionModel>(getEmptySelection());
	const ignoreNextSelectionChangeRef = useRef(false);
	const [leadCache, setLeadCache] = useState<Record<string, Lead>>({});
	const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
	const [rowMenuAnchor, setRowMenuAnchor] = useState<null | HTMLElement>(
		null
	);
	const [activeMenuRow, setActiveMenuRow] = useState<Lead | null>(null);
	const [deleteCampaignDialogOpen, setDeleteCampaignDialogOpen] =
		useState(false);
	const [deleteConfirmDialogOpen, setDeleteConfirmDialogOpen] =
		useState(false);
	const [leadCampaigns, setLeadCampaigns] = useState<
		{ campaignId: string; campaignName: string }[]
	>([]);
	const [leadCampaignsLoading, setLeadCampaignsLoading] = useState(false);
	const [selectedCampaignIds, setSelectedCampaignIds] = useState<string[]>(
		[]
	);
	const [deleteAction, setDeleteAction] = useState<DeleteAction | null>(null);
	const [isDeleteLoading, setIsDeleteLoading] = useState(false);
	const [moveToCampaignModalOpen, setMoveToCampaignModalOpen] =
		useState(false);
	const [actionsMenuAnchor, setActionsMenuAnchor] =
		useState<null | HTMLElement>(null);
	const campaignsFetchedRef = useRef(false);

	const hasActiveFilters =
		search !== "" ||
		assigned !== "" ||
		campaignFilter.length > 0 ||
		startDate !== "" ||
		endDate !== "";

	useEffect(() => {
		if (!userId) return;

		const checkPending = async () => {
			if (isClearingPending(userId, GLOBAL_KEY)) {
				setHasPendingUpload(false);
				return;
			}

			const records = await getLeadsByCampaign(userId, GLOBAL_KEY);

			const hasPending = records.some(
				r => r.type === "valid" && r.status === "pending"
			);

			setHasPendingUpload(hasPending);
		};

		checkPending();
	}, [userId]);

	useEffect(() => {
		if (!userId) return;
		if (!isClearingPending(userId, GLOBAL_KEY)) return;

		const worker = new Worker(
			new URL("../workers/clearWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage({ userId, campaignId: GLOBAL_KEY });

		worker.onmessage = e => {
			if (e.data.type === "DONE") {
				removeClearingFlag(userId, GLOBAL_KEY);
			}
			worker.terminate();
		};
	}, [userId]);

	useEffect(() => {
		const t = setTimeout(() => {
			setDebouncedSearch(search);
			setPaginationModel(prev => ({ ...prev, page: 0 }));
		}, 400);
		return () => clearTimeout(t);
	}, [search]);

	const fetchMoreCampaigns = useCallback(async () => {
		if (isFetchingMore || !hasMoreCampaigns) return;

		setIsFetchingMore(true);
		try {
			const nextPage = campaignPage + 1;
			const res = await apiClient.get("/api/campaigns/get-campaigns", {
				params: { page: nextPage, limit: 10 },
			});

			const newCampaigns = res.data.data ?? [];

			if (newCampaigns.length < 10) {
				setHasMoreCampaigns(false);
			}

			setCampaigns(prev => [...prev, ...newCampaigns]);
			setCampaignPage(nextPage);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setIsFetchingMore(false);
		}
	}, [campaignPage, isFetchingMore, hasMoreCampaigns]);

	const campaignFilterKey = campaignFilter.join(",");

	useEffect(() => {
		if (campaignFilter.length === 0) return;
		if (campaignsFetchedRef.current) return;
		campaignsFetchedRef.current = true;

		apiClient
			.get("/api/campaigns/get-campaigns", {
				params: { page: 1, limit: 10 },
			})
			.then(res => {
				const data = res.data.data ?? [];
				setCampaigns(data);
				if (data.length < 10) setHasMoreCampaigns(false);
			})
			.catch(err => {
				showNotification(getErrorMessage(err), "error");
				campaignsFetchedRef.current = false;
			});
	}, []);

	const handleCampaignDropdownOpen = useCallback(async () => {
		if (campaignsFetchedRef.current) return;
		campaignsFetchedRef.current = true;
		try {
			const res = await apiClient.get("/api/campaigns/get-campaigns", {
				params: { page: 1, limit: 10 },
			});
			const data = res.data.data ?? [];
			setCampaigns(data);
			if (data.length < 10) setHasMoreCampaigns(false);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
			campaignsFetchedRef.current = false;
		}
	}, [showNotification]);

	const fetchLeads = useCallback(async () => {
		setIsLoading(true);
		try {
			const params: Record<string, string | number> = {
				page: paginationModel.page + 1,
				pageSize: paginationModel.pageSize,
			};
			if (debouncedSearch) params.search = debouncedSearch;
			if (assigned) params.assigned = assigned;
			if (campaignFilterKey) params.campaignId = campaignFilterKey;
			if (startDate) params.startDate = startDate;
			if (endDate) params.endDate = endDate;

			const res = await apiClient.get("/api/lead/all", { params });
			setLeads(res.data.data);
			setLeadCache(prev => {
				const next = { ...prev };
				(res.data.data as Lead[]).forEach(lead => {
					next[lead._id] = lead;
				});
				return next;
			});
			setTotal(res.data.total);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
			setLeads([]);
			setTotal(0);
		} finally {
			setIsLoading(false);
		}
	}, [
		paginationModel.page,
		paginationModel.pageSize,
		debouncedSearch,
		assigned,
		campaignFilterKey,
		startDate,
		endDate,
	]);

	useEffect(() => {
		fetchLeads();
	}, [fetchLeads]);

	const handleClearFilters = () => {
		resetFilters();
		setPaginationModel(prev => ({ ...prev, page: 0 }));
	};

	const handleSelectChange =
		(key: keyof typeof defaultLeadFilters) => (e: SelectChangeEvent) => {
			const value = e.target.value;

			if (key === "assigned" && value === "unassigned") {
				setFilters({
					assigned: value,
					campaignFilter: [],
				});
			} else {
				setFilters({ [key]: value });
			}

			setPaginationModel(prev => ({ ...prev, page: 0 }));
		};
	const currentPageRowIds = useMemo(
		() => new Set(leads.map(l => l._id)),
		[leads]
	);

	const handleRowSelectionChange = (newSelection: GridRowSelectionModel) => {
		if (ignoreNextSelectionChangeRef.current) {
			ignoreNextSelectionChangeRef.current = false;
			return;
		}

		if (newSelection.type === "exclude") {
			const selectedOnPage = new Set(
				leads.map(l => l._id).filter(id => !newSelection.ids.has(id))
			);
			setSelectedRows(prev => {
				const mergedIds = new Set(prev.ids);
				currentPageRowIds.forEach(id => {
					if (selectedOnPage.has(id)) {
						mergedIds.add(id);
					} else {
						mergedIds.delete(id);
					}
				});
				return { type: "include", ids: mergedIds };
			});
			return;
		}

		setSelectedRows(prev => {
			const mergedIds = new Set(prev.ids);
			currentPageRowIds.forEach(id => {
				if (newSelection.ids.has(id)) {
					mergedIds.add(id);
				} else {
					mergedIds.delete(id);
				}
			});
			return { type: "include", ids: mergedIds };
		});
	};

	const clearLeadSelection = () => {
		ignoreNextSelectionChangeRef.current = true;
		setSelectedRows(getEmptySelection());
		setMobileDrawerOpen(false);
	};

	const selectedLeadCount = selectedRows.ids.size;

	const selectedLeadIds = useMemo(
		() => Array.from(selectedRows.ids) as string[],
		[selectedRows]
	);

	const selectedLeads = useMemo(
		() =>
			selectedLeadIds
				.map(id => leadCache[id])
				.filter((lead): lead is Lead => Boolean(lead)),
		[selectedLeadIds, leadCache]
	);

	const sidebarOpen = selectedLeadCount > 0;

	const handleRemoveLead = (leadId: string) => {
		setSelectedRows(prev => {
			const newIds = new Set(prev.ids);
			newIds.delete(leadId);
			return { type: "include", ids: newIds };
		});
	};

	const fetchLeadCampaigns = async (leadId: string) => {
		setLeadCampaignsLoading(true);
		try {
			const res = await apiClient.get(`/api/lead/${leadId}/campaigns`, {
				params: { limit: 10 },
			});
			setLeadCampaigns(res.data.data ?? []);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setLeadCampaignsLoading(false);
		}
	};

	const handleDeleteConfirm = async () => {
		if (!activeMenuRow || !deleteAction) return;
		setIsDeleteLoading(true);
		try {
			await apiClient.delete(`/api/lead/${activeMenuRow._id}`, {
				data: {
					action: deleteAction,
					...(deleteAction === "remove-from-campaigns" && {
						campaignIds: selectedCampaignIds,
					}),
				},
			});
			showNotification(
				deleteAction === "delete-globally"
					? "Lead permanently deleted."
					: `Lead removed from ${selectedCampaignIds.length} campaign(s).`,
				"success"
			);
			setDeleteConfirmDialogOpen(false);
			setActiveMenuRow(null);
			setSelectedCampaignIds([]);
			setDeleteAction(null);
			fetchLeads();
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setIsDeleteLoading(false);
		}
	};

	const columns: GridColDef[] = [
		{
			field: "name",
			headerName: "Name",
			flex: 1,
			minWidth: 160,
			renderCell: params => {
				const name = [
					params.row.firstName,
					params.row.middleName,
					params.row.lastName,
				]
					.filter(Boolean)
					.join(" ");
				return (
					<div style={{ textTransform: "capitalize" }}>{name}</div>
				);
			},
		},
		{
			field: "studentMobile",
			headerName: "Student Mobile",
			flex: 0.8,
			minWidth: 130,
			valueGetter: (_: unknown, row: Lead) => row.studentMobile || "—",
		},
		{
			field: "parentMobile",
			headerName: "Parent Mobile",
			flex: 0.8,
			minWidth: 130,
			valueGetter: (_: unknown, row: Lead) => row.parentMobile || "—",
		},
		{
			field: "whatsappNumber",
			headerName: "WhatsApp",
			flex: 0.8,
			minWidth: 130,
			valueGetter: (_: unknown, row: Lead) => row.whatsappNumber || "—",
		},
		{
			field: "city",
			headerName: "City",
			flex: 0.8,
			minWidth: 100,
			valueGetter: (_: unknown, row: Lead) => row.city || "—",
		},
		{
			field: "schoolName",
			headerName: "School",
			flex: 1,
			minWidth: 150,
			valueGetter: (_: unknown, row: Lead) => row.schoolName || "—",
		},
		{
			field: "stream",
			headerName: "Stream",
			flex: 0.6,
			minWidth: 100,
			valueGetter: (_: unknown, row: Lead) => row.stream || "—",
		},
		{
			field: "class",
			headerName: "Class",
			flex: 0.6,
			minWidth: 80,
			valueGetter: (_: unknown, row: Lead) =>
				row.class ? `Class ${row.class}` : "—",
		},
		{
			field: "campaignCount",
			headerName: "In Campaigns",
			flex: 1,
			minWidth: 120,
			headerAlign: "center",
			align: "center",
			renderCell: params => (
				<Chip
					label={params.row.campaignCount}
					size="small"
					onClick={e => {
						e.stopPropagation();
						setSelectedLeadId(params.row._id);
						setCampaignModalOpen(true);
					}}
					sx={{
						fontSize: 11,
						height: 22,
						minWidth: 28,
						cursor: "pointer",
					}}
				/>
			),
		},
		{
			field: "createdAt",
			headerName: "Created Date",
			flex: 0.7,
			minWidth: 120,
			valueGetter: (_: unknown, row: Lead) => formatDate(row.createdAt),
		},
		{
			field: "actions",
			headerName: "Actions",
			width: 80,
			sortable: false,
			disableColumnMenu: true,
			headerAlign: "center",
			align: "center",
			renderCell: params => (
				<IconButton
					size="small"
					onClick={e => {
						e.stopPropagation();
						setRowMenuAnchor(e.currentTarget);
						setActiveMenuRow(params.row);
					}}
				>
					<MoreVertIcon fontSize="small" />
				</IconButton>
			),
		},
	];

	const uploadLoading = hasPendingUpload === null;
	const uploadLabel = uploadLoading
		? "Loading..."
		: hasPendingUpload
			? "Continue Upload"
			: "Add Leads";
	const uploadColor: "primary" | "warning" = hasPendingUpload
		? "warning"
		: "primary";

	const selectedLeadsPanel = (
		<Box
			sx={{
				width: isMobile ? "100%" : 320,
				height: "100%",
				display: "flex",
				flexDirection: "column",
				overflowY: "hidden",
				px: 2.5,
				py: 2,
				bgcolor: "background.paper",
			}}
		>
			<Stack
				direction="row"
				alignItems="center"
				justifyContent="space-between"
				mb={2}
			>
				<Stack direction="row" alignItems="center" spacing={1.5}>
					<Typography variant="h6" fontWeight={600}>
						Selected Leads
					</Typography>
					<Chip
						label={selectedLeadCount}
						color="primary"
						size="small"
						sx={{
							fontWeight: 600,
							fontSize: 13,
							height: 26,
							minWidth: 26,
							borderRadius: "50px",
						}}
					/>
				</Stack>
				<Stack direction="row" spacing={1} alignItems="center">
					<Button
						size="small"
						variant="outlined"
						endIcon={<KeyboardArrowDownIcon />}
						onClick={e => setActionsMenuAnchor(e.currentTarget)}
					>
						Actions
					</Button>
					{isMobile && (
						<IconButton
							size="small"
							onClick={() => setMobileDrawerOpen(false)}
						>
							<CloseIcon fontSize="small" />
						</IconButton>
					)}
				</Stack>
			</Stack>

			<Divider sx={{ mb: 2 }} />

			<Stack spacing={1} sx={{ flex: 1, overflowY: "auto" }}>
				{selectedLeads.map(lead => (
					<Box
						key={lead._id}
						sx={{
							px: 1.5,
							py: 1.25,
							borderRadius: 1,
							border: "1px solid",
							borderColor: "divider",
							bgcolor: "background.default",
						}}
					>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
						>
							<Typography
								variant="body2"
								fontWeight={600}
								noWrap
								sx={{
									flex: 1,
									mr: 1,
									textTransform: "capitalize",
								}}
							>
								{[
									lead.firstName,
									lead.middleName,
									lead.lastName,
								]
									.filter(Boolean)
									.join(" ") || lead._id}
							</Typography>
							<IconButton
								size="small"
								onClick={() => handleRemoveLead(lead._id)}
								sx={{ p: 0.3 }}
							>
								<CloseIcon sx={{ fontSize: 14 }} />
							</IconButton>
						</Stack>
						{lead.studentMobile && (
							<Typography
								variant="caption"
								color="text.secondary"
								display="block"
							>
								<CallIcon fontSize="inherit" sx={{ mr: 0.5 }} />
								{lead.studentMobile}
							</Typography>
						)}

						{lead.parentMobile && (
							<Typography
								variant="caption"
								color="text.secondary"
								display="block"
							>
								<CallIcon fontSize="inherit" sx={{ mr: 0.5 }} />
								{lead.parentMobile}
							</Typography>
						)}

						{lead.whatsappNumber && (
							<Typography
								variant="caption"
								color="text.secondary"
								display="block"
							>
								<WhatsAppIcon
									fontSize="inherit"
									sx={{ mr: 0.5 }}
								/>
								{lead.whatsappNumber}
							</Typography>
						)}
					</Box>
				))}
			</Stack>

			<Divider sx={{ mt: 2, mb: 1.5 }} />

			<Button
				variant="outlined"
				fullWidth
				sx={{ borderRadius: 2 }}
				onClick={clearLeadSelection}
			>
				Clear Selection
			</Button>
		</Box>
	);

	return (
		<>
			<Stack
				sx={{
					height: "100%",
					overflow: "hidden",
					paddingRight: sidebarOpen && !isMobile ? "320px" : 0,
					paddingBottom: sidebarOpen && isMobile ? "64px" : 0,
					transition: "padding 0.25s ease",
				}}
			>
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
						placeholder="Search by name or mobile"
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
					<Button
						variant="outlined"
						disableElevation
						size="small"
						startIcon={<HistoryIcon />}
						onClick={() => navigate("/lead-activity")}
						sx={{
							px: 2.5,
							height: 40,
							whiteSpace: "nowrap",
							boxShadow: "none",
							textTransform: "none",
							fontWeight: 600,
						}}
					>
						Activity
					</Button>
					<Button
						variant="contained"
						color={uploadColor}
						onClick={() => setUploadModalOpen(true)}
						startIcon={<CloudUploadIcon />}
						disabled={uploadLoading}
						sx={{
							px: 3.5,
							height: 40,
							whiteSpace: "nowrap",
							boxShadow: "none",
							textTransform: "none",
							fontWeight: 600,
						}}
					>
						{uploadLabel}
					</Button>
				</Box>

				<Box mb={2} sx={{ flexShrink: 0 }}>
					<Box
						sx={{
							display: "flex",
							gap: 1.5,
							flexWrap: { xs: "wrap", sm: "nowrap" },
							alignItems: "center",
						}}
					>
						<Select
							size="small"
							value={assigned}
							onChange={handleSelectChange("assigned")}
							displayEmpty
							sx={{ flex: 1, minWidth: 150 }}
						>
							<MenuItem value="">
								<Typography fontSize={13}>All Leads</Typography>
							</MenuItem>
							<MenuItem value="assigned">
								<Typography fontSize={13}>
									In Campaign
								</Typography>
							</MenuItem>
							<MenuItem value="unassigned">
								<Typography fontSize={13}>
									Not In Campaign
								</Typography>
							</MenuItem>
						</Select>

						<Select
							size="small"
							multiple
							value={campaignFilter}
							onOpen={handleCampaignDropdownOpen}
							onChange={e => {
								const val = e.target.value;
								setFilters({
									campaignFilter:
										typeof val === "string"
											? val.split(",")
											: val,
								});
								setPaginationModel(prev => ({
									...prev,
									page: 0,
								}));
							}}
							displayEmpty
							disabled={assigned === "unassigned"}
							sx={{ flex: 1, minWidth: 180 }}
							renderValue={selected => {
								if ((selected as string[]).length === 0) {
									return (
										<Typography fontSize={13}>
											All Campaigns
										</Typography>
									);
								}
								const names = (selected as string[])
									.map(
										id =>
											campaigns.find(c => c._id === id)
												?.campaignName ?? id
									)
									.join(", ");
								return (
									<Typography
										fontSize={13}
										noWrap
										title={names}
									>
										{names}
									</Typography>
								);
							}}
							MenuProps={{
								PaperProps: {
									onScroll: fetchMoreCampaigns,
									style: { maxHeight: 300, width: 300 },
								},
							}}
						>
							{campaigns.map(c => (
								<MenuItem
									key={c._id}
									value={c._id}
									sx={{
										whiteSpace: "normal",
										alignItems: "flex-start",
										px: 0.1,
									}}
								>
									<Checkbox
										checked={campaignFilter.includes(c._id)}
										size="small"
										sx={{
											py: 0.25,
											alignSelf: "flex-start",
											mt: "2px",
										}}
									/>
									<Typography
										fontSize={13}
										sx={{
											wordBreak: "break-all",
											whiteSpace: "normal",
											lineHeight: 1.4,
											py: 0.5,
										}}
									>
										{c.campaignName}
									</Typography>
								</MenuItem>
							))}

							{isFetchingMore && (
								<Box
									sx={{
										display: "flex",
										justifyContent: "center",
										py: 1,
									}}
								>
									<CircularProgress size={20} thickness={5} />
								</Box>
							)}
						</Select>
						<TextField
							size="small"
							type="date"
							label="From Date"
							value={startDate}
							onChange={e => {
								setFilters({ startDate: e.target.value });
								setPaginationModel(prev => ({
									...prev,
									page: 0,
								}));
							}}
							slotProps={{
								inputLabel: { shrink: true },
								htmlInput: { max: endDate || getTodayDate },
							}}
							sx={{ flex: 1, minWidth: 150 }}
						/>

						<TextField
							size="small"
							type="date"
							label="To Date"
							value={endDate}
							onChange={e => {
								setFilters({ endDate: e.target.value });
								setPaginationModel(prev => ({
									...prev,
									page: 0,
								}));
							}}
							slotProps={{
								inputLabel: { shrink: true },
								htmlInput: {
									min: startDate || undefined,
									max: getTodayDate,
								},
							}}
							sx={{ flex: 1, minWidth: 150 }}
						/>

						{hasActiveFilters && (
							<Button
								size="small"
								variant="outlined"
								color="error"
								onClick={handleClearFilters}
								sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
							>
								Clear Filters
							</Button>
						)}
					</Box>
				</Box>

				<Box sx={{ flex: 1, overflow: "hidden", minHeight: 0 }}>
					<DataGrid
						rows={leads}
						columns={columns}
						getRowId={row => row._id}
						rowCount={total}
						paginationMode="server"
						paginationModel={paginationModel}
						onPaginationModelChange={setPaginationModel}
						pageSizeOptions={[10, 25, 50]}
						loading={isLoading}
						checkboxSelection
						disableRowSelectionOnClick
						rowSelectionModel={selectedRows}
						onRowSelectionModelChange={handleRowSelectionChange}
						sx={{ height: "100%" }}
						slots={{
							noRowsOverlay: () => (
								<NoRowsOverlay
									icon={PeopleAltOutlinedIcon}
									primaryMessage="No leads found"
									secondaryMessage={
										hasActiveFilters
											? "No leads match your filters."
											: "No leads have been uploaded yet."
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
			</Stack>
			{!isMobile && (
				<Box
					sx={{
						position: "fixed",
						top: 81,
						right: 0,
						bottom: 0,
						width: sidebarOpen ? 320 : 0,
						overflow: "hidden",
						zIndex: 1200,
						transition: "width 0.25s ease",
						boxShadow: sidebarOpen
							? "-4px 0 12px rgba(0,0,0,0.08)"
							: "none",
					}}
				>
					{sidebarOpen && selectedLeadsPanel}
				</Box>
			)}

			<LeadUploadModal
				open={uploadModalOpen}
				onClose={() => setUploadModalOpen(false)}
				campaignId={GLOBAL_KEY}
				isGlobal={true}
				onSuccess={() => {
					fetchLeads();
				}}
			/>

			<CampaignListModal
				open={campaignModalOpen}
				onClose={() => setCampaignModalOpen(false)}
				leadId={selectedLeadId || ""}
			/>
			{isMobile && sidebarOpen && (
				<Box
					sx={{
						position: "fixed",
						bottom: 0,
						left: 0,
						right: 0,
						zIndex: 1300,
						bgcolor: "background.paper",
						borderTop: "1px solid",
						borderColor: "divider",
						px: 2,
						py: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						boxShadow: "0 -2px 12px rgba(0,0,0,0.08)",
					}}
				>
					<Stack direction="row" alignItems="center" spacing={1}>
						<Chip
							label={selectedLeadCount}
							color="primary"
							size="small"
							sx={{ fontWeight: 700 }}
						/>
						<Typography variant="body2" fontWeight={500}>
							Lead{selectedLeadCount > 1 ? "s" : ""} selected
						</Typography>
					</Stack>
					<Stack direction="row" spacing={1}>
						<Button
							size="small"
							variant="outlined"
							onClick={clearLeadSelection}
						>
							Clear
						</Button>
						<Button
							size="small"
							variant="contained"
							disableElevation
							onClick={() => setMobileDrawerOpen(true)}
						>
							View
						</Button>
					</Stack>
				</Box>
			)}

			{isMobile && (
				<SwipeableDrawer
					anchor="bottom"
					open={mobileDrawerOpen && selectedLeadCount > 0}
					onOpen={() => setMobileDrawerOpen(true)}
					onClose={() => setMobileDrawerOpen(false)}
					disableSwipeToOpen
					sx={{
						"& .MuiDrawer-paper": {
							borderTopLeftRadius: 16,
							borderTopRightRadius: 16,
							maxHeight: "75vh",
							overflow: "hidden",
						},
					}}
				>
					<Box
						sx={{
							width: 40,
							height: 4,
							bgcolor: "divider",
							borderRadius: 2,
							mx: "auto",
							mt: 1.5,
							mb: 0.5,
						}}
					/>
					{selectedLeadsPanel}
				</SwipeableDrawer>
			)}
			<Menu
				anchorEl={rowMenuAnchor}
				open={Boolean(rowMenuAnchor)}
				onClose={() => {
					setRowMenuAnchor(null);
					setActiveMenuRow(null);
				}}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				slotProps={{
					paper: { elevation: 3, sx: { minWidth: 170 } },
				}}
			>
				<MenuItem
					onClick={() => {
						setRowMenuAnchor(null);
						setSelectedLeadId(activeMenuRow?._id || null);
						setCampaignModalOpen(true);
					}}
				>
					<VisibilityIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>
					<Typography fontSize={14}>View Campaigns</Typography>
				</MenuItem>
				<MenuItem
					onClick={() => {
						setRowMenuAnchor(null);
						setMoveToCampaignModalOpen(true);
					}}
				>
					<CampaignOutlinedIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "primary.main" }}
					/>
					<Typography fontSize={14}>Move to Campaign</Typography>
				</MenuItem>

				<MenuItem
					onClick={() => {
						setRowMenuAnchor(null);
						if (!activeMenuRow) return;
						setSelectedCampaignIds([]);

						if (activeMenuRow.campaignCount === 0) {
							setDeleteAction("delete-globally");
							setDeleteConfirmDialogOpen(true);
						} else {
							fetchLeadCampaigns(activeMenuRow._id);
							setDeleteCampaignDialogOpen(true);
						}
					}}
					sx={{ color: "error.main" }}
				>
					<DeleteIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "error.main" }}
					/>
					<Typography fontSize={14} color="error">
						Delete Lead
					</Typography>
				</MenuItem>
				<MenuItem
					onClick={() => {
						setRowMenuAnchor(null);

						if (!activeMenuRow) return;

						navigate(`/leads/${activeMenuRow._id}/timeline`);
					}}
				>
					<HistoryIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>

					<Typography fontSize={14}>View Activity</Typography>
				</MenuItem>
			</Menu>
			<Menu
				anchorEl={actionsMenuAnchor}
				open={Boolean(actionsMenuAnchor)}
				onClose={() => setActionsMenuAnchor(null)}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				sx={{ mt: 1 }}
			>
				<MenuItem
					onClick={() => {
						setActionsMenuAnchor(null);
						setActiveMenuRow(null);
						setMoveToCampaignModalOpen(true);
					}}
				>
					<CampaignOutlinedIcon
						sx={{ mr: 1, color: "primary.main" }}
					/>
					<Typography fontSize={14}>Move to Campaign</Typography>
				</MenuItem>
			</Menu>
			<Dialog
				open={deleteCampaignDialogOpen}
				onClose={() => {
					setDeleteCampaignDialogOpen(false);
					setActiveMenuRow(null);
					setSelectedCampaignIds([]);
				}}
				maxWidth="xs"
				fullWidth
				slotProps={{
					paper: {
						sx: {
							borderRadius: 1,
							maxHeight: "60vh",
							display: "flex",
							flexDirection: "column",
						},
					},
				}}
			>
				<Box sx={{ px: 2.5, pt: 2.5, pb: 1.5 }}>
					<Typography fontWeight={700} fontSize={16}>
						Delete Lead
					</Typography>
				</Box>

				<DialogContent
					sx={{
						p: 0,
						display: "flex",
						flexDirection: "column",
						overflow: "hidden",
					}}
				>
					{leadCampaignsLoading ? (
						<Box
							sx={{
								display: "flex",
								justifyContent: "center",
								py: 5,
							}}
						>
							<CircularProgress size={26} />
						</Box>
					) : leadCampaigns.length === 0 ? (
						<Typography
							variant="body2"
							color="text.secondary"
							textAlign="center"
							py={4}
						>
							This lead is not in any campaign.
						</Typography>
					) : (
						<>
							<Box
								sx={{
									display: "flex",
									alignItems: "center",
									px: 2.5,
									py: 1,
									cursor: "pointer",
									userSelect: "none",
									bgcolor:
										selectedCampaignIds.length ===
										leadCampaigns.length
											? "primary.50"
											: "action.hover",
									borderTop: "1px solid",
									borderBottom: "1px solid",
									borderColor: "divider",
									"&:hover": { bgcolor: "action.selected" },
								}}
								onClick={() => {
									setSelectedCampaignIds(
										selectedCampaignIds.length ===
											leadCampaigns.length
											? []
											: leadCampaigns.map(
													c => c.campaignId
												)
									);
								}}
							>
								<Checkbox
									size="small"
									sx={{ p: 0, mr: 1.5 }}
									checked={
										selectedCampaignIds.length ===
											leadCampaigns.length &&
										leadCampaigns.length > 0
									}
									indeterminate={
										selectedCampaignIds.length > 0 &&
										selectedCampaignIds.length <
											leadCampaigns.length
									}
									onChange={() => {}}
								/>
								<Typography
									variant="body2"
									fontWeight={600}
									fontSize={13}
								>
									Select All
								</Typography>
								<Chip
									label={`${selectedCampaignIds.length} / ${leadCampaigns.length}`}
									size="small"
									sx={{
										ml: "auto",
										fontSize: 11,
										height: 20,
									}}
								/>
							</Box>

							<Box sx={{ overflowY: "auto", flex: 1 }}>
								{leadCampaigns.map((c, index) => (
									<Box key={c.campaignId}>
										<Box
											sx={{
												display: "flex",
												alignItems: "center",
												px: 2.5,
												py: 1.25,
												cursor: "pointer",
												userSelect: "none",
												bgcolor:
													selectedCampaignIds.includes(
														c.campaignId
													)
														? "action.selected"
														: "transparent",
												"&:hover": {
													bgcolor: "action.hover",
												},
											}}
											onClick={() => {
												setSelectedCampaignIds(prev =>
													prev.includes(c.campaignId)
														? prev.filter(
																id =>
																	id !==
																	c.campaignId
															)
														: [
																...prev,
																c.campaignId,
															]
												);
											}}
										>
											<Checkbox
												size="small"
												sx={{
													p: 0,
													mr: 1.5,
													flexShrink: 0,
												}}
												checked={selectedCampaignIds.includes(
													c.campaignId
												)}
												onChange={() => {}}
											/>
											<Typography
												variant="body2"
												fontSize={13}
												sx={{
													flex: 1,
													mr: 1.5,
													wordBreak: "break-word",
													lineHeight: 1.5,
												}}
											>
												{c.campaignName}
											</Typography>
										</Box>
										{index < leadCampaigns.length - 1 && (
											<Divider sx={{ mx: 2.5 }} />
										)}
									</Box>
								))}
							</Box>
						</>
					)}
				</DialogContent>

				<Divider />
				<Box
					sx={{
						px: 1,
						py: 1,
						display: "flex",
						flexDirection: "column",
						gap: 1,
					}}
				>
					<Stack direction="row" spacing={1}>
						<Button
							fullWidth
							size="small"
							variant="outlined"
							color="error"
							disabled={selectedCampaignIds.length === 0}
							onClick={() => {
								setDeleteAction("remove-from-campaigns");
								setDeleteCampaignDialogOpen(false);
								setDeleteConfirmDialogOpen(true);
							}}
							sx={{ fontWeight: 600 }}
						>
							Remove from Selected
							{selectedCampaignIds.length > 0 &&
								` (${selectedCampaignIds.length})`}
						</Button>
						<Button
							fullWidth
							size="small"
							variant="contained"
							color="error"
							disableElevation
							onClick={() => {
								setDeleteAction("delete-globally");
								setDeleteCampaignDialogOpen(false);
								setDeleteConfirmDialogOpen(true);
							}}
							sx={{ fontWeight: 600 }}
						>
							Delete lead permanently
						</Button>
					</Stack>

					<Button
						size="small"
						fullWidth
						onClick={() => {
							setDeleteCampaignDialogOpen(false);
							setActiveMenuRow(null);
							setSelectedCampaignIds([]);
						}}
						sx={{ color: "text.secondary" }}
					>
						Cancel
					</Button>
				</Box>
			</Dialog>
			<Dialog
				open={deleteConfirmDialogOpen}
				onClose={() => {
					if (isDeleteLoading) return;
					setDeleteConfirmDialogOpen(false);
					if (
						activeMenuRow &&
						(activeMenuRow.campaignCount ?? 0) > 0
					) {
						setDeleteCampaignDialogOpen(true);
					} else {
						setActiveMenuRow(null);
						setDeleteAction(null);
					}
				}}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle sx={{ fontWeight: 600, fontSize: 17, pb: 0.5 }}>
					{deleteAction === "delete-globally"
						? "Permanently Delete Lead"
						: "Confirm Removal"}
				</DialogTitle>

				<DialogContent>
					<Typography variant="body2" color="text.secondary">
						{deleteAction === "delete-globally" ? (
							<>
								This will permanently delete{" "}
								<Typography
									component="span"
									variant="body2"
									fontWeight={600}
									color="text.primary"
								>
									{activeMenuRow
										? [
												activeMenuRow.firstName,
												activeMenuRow.middleName,
												activeMenuRow.lastName,
											]
												.filter(Boolean)
												.join(" ")
										: "this lead"}
								</Typography>{" "}
								from the entire platform
								{(activeMenuRow?.campaignCount ?? 0) > 0 && (
									<>
										{" "}
										and remove them from{" "}
										<Typography
											component="span"
											variant="body2"
											fontWeight={600}
											color="text.primary"
										>
											{activeMenuRow?.campaignCount}{" "}
											campaign
											{(activeMenuRow?.campaignCount ??
												0) > 1
												? "s"
												: ""}
										</Typography>
									</>
								)}
								. This action cannot be undone.
							</>
						) : (
							<>
								Remove{" "}
								<Typography
									component="span"
									variant="body2"
									fontWeight={600}
									color="text.primary"
								>
									{activeMenuRow
										? [
												activeMenuRow.firstName,
												activeMenuRow.middleName,
												activeMenuRow.lastName,
											]
												.filter(Boolean)
												.join(" ")
										: "this lead"}
								</Typography>{" "}
								from{" "}
								<Typography
									component="span"
									variant="body2"
									fontWeight={600}
									color="text.primary"
								>
									{selectedCampaignIds.length} campaign
									{selectedCampaignIds.length > 1 ? "s" : ""}
								</Typography>
								? This action cannot be undone.
							</>
						)}
					</Typography>
				</DialogContent>

				<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
					<Button
						disabled={isDeleteLoading}
						onClick={() => {
							setDeleteConfirmDialogOpen(false);
							if (
								activeMenuRow &&
								(activeMenuRow.campaignCount ?? 0) > 0
							) {
								setDeleteCampaignDialogOpen(true);
							} else {
								setActiveMenuRow(null);
								setDeleteAction(null);
							}
						}}
					>
						Back
					</Button>
					<Button
						variant="contained"
						color="error"
						disableElevation
						disabled={isDeleteLoading}
						onClick={handleDeleteConfirm}
						startIcon={
							isDeleteLoading ? (
								<CircularProgress size={14} color="inherit" />
							) : undefined
						}
					>
						{deleteAction === "delete-globally"
							? "Delete Permanently"
							: "Confirm Remove"}
					</Button>
				</DialogActions>
			</Dialog>
			{moveToCampaignModalOpen && (
				<MoveToCampaignModal
					open={moveToCampaignModalOpen}
					onClose={() => setMoveToCampaignModalOpen(false)}
					leads={activeMenuRow ? [activeMenuRow] : selectedLeads}
					onSuccess={() => {
						fetchLeads();

						clearLeadSelection();

						setMoveToCampaignModalOpen(false);

						setActiveMenuRow(null);

						setRowMenuAnchor(null);

						setActionsMenuAnchor(null);
					}}
				/>
			)}
		</>
	);
}

export default AllLeadsPage;
