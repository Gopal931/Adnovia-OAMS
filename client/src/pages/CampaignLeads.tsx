import { useEffect, useMemo, useRef, useState, memo, useCallback } from "react";
import { useParams } from "react-router-dom";
import {
	Autocomplete,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	Box,
	Card,
	Chip,
	CircularProgress,
	Divider,
	InputAdornment,
	MenuItem,
	Select,
	Stack,
	Tabs,
	Tab,
	TextField,
	Typography,
	Button,
	IconButton,
	Checkbox,
	Tooltip,
	SwipeableDrawer,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import {
	DataGrid,
	type GridRenderCellParams,
	type GridColDef,
	type GridPaginationModel,
	type GridRowSelectionModel,
} from "@mui/x-data-grid";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import apiClient from "../config/axios";
import type { Campaign, CampaignAssignedCaller, LeadRow } from "../types";
import FullScreenLoader from "../component/FullScreenLoader";
import { useNotification } from "../contexts/NotificationContext";
import PersonAddAlt1Icon from "@mui/icons-material/PersonAddAlt1";
import Menu from "@mui/material/Menu";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import PersonIcon from "@mui/icons-material/Person";
import CallIcon from "@mui/icons-material/Call";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import EditLeadDialog from "../component/Modals/EditLeadModel";
import { STAGES, callingStatusNumToStr } from "../constants/index";
import { getAccess } from "../layout/accessRules";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import { useAuth } from "../contexts/AuthContext";
import LeadPreviewDialog from "../component/Modals/LeadPreviewDialog";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { leadStatusColor, getErrorMessage } from "../component/common/index";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";
import { usePageFilters } from "../hooks/usePageFilters";
import { useFilterStore } from "../store/index";
import AddIcCallOutlinedIcon from "@mui/icons-material/AddIcCallOutlined";

const getCallerLabel = (caller: CampaignAssignedCaller) => {
	const fullName =
		`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim();
	return fullName;
};

const getLeadName = (lead: LeadRow) =>
	[lead.firstName, lead.middleName, lead.lastName].filter(Boolean).join(" ");

const menuHandlerRef = {
	current: null as ((anchor: HTMLElement, row: LeadRow) => void) | null,
};

const getEmptySelection = (): GridRowSelectionModel => ({
	type: "include",
	ids: new Set(),
});
const CALLER_PAGE_LIMIT = 10;

const CallerFilterSelect = memo(function CallerFilterSelect({
	callerFilter,
	campaignId,
	onChange,
}: {
	callerFilter: string[];
	campaignId: string | undefined;
	onChange: (val: string[]) => void;
}) {
	const { showNotification } = useNotification();
	const [callerSearch, setCallerSearch] = useState("");
	const [callers, setCallers] = useState<CampaignAssignedCaller[]>([]);
	const [loading, setLoading] = useState(false);
	const [loadingMore, setLoadingMore] = useState(false);
	const [open, setOpen] = useState(false);
	const [page, setPage] = useState(1);
	const [hasMore, setHasMore] = useState(true);
	const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(
		null
	);
	const currentSearchRef = useRef("");

	const fetchCallers = useCallback(
		async (pageNum: number, search: string, reset: boolean) => {
			if (!campaignId) return;
			if (reset) setLoading(true);
			else setLoadingMore(true);
			try {
				const res = await apiClient.get(
					`/api/campaigns/${campaignId}/callers`,
					{
						params: {
							page: pageNum,
							limit: CALLER_PAGE_LIMIT,
							search,
						},
					}
				);
				const data: CampaignAssignedCaller[] = Array.isArray(
					res.data?.data
				)
					? res.data.data
					: [];
				const total: number = res.data?.pagination?.total ?? 0;

				setCallers(prev => (reset ? data : [...prev, ...data]));
				setHasMore(pageNum * CALLER_PAGE_LIMIT < total);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLoading(false);
				setLoadingMore(false);
			}
		},
		[campaignId, showNotification]
	);

	const handleOpen = () => {
		setOpen(true);
		setCallerSearch("");
		currentSearchRef.current = "";
		setPage(1);
		setHasMore(true);
		fetchCallers(1, "", true);
	};

	const handleSearchChange = (value: string) => {
		setCallerSearch(value);
		if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
		searchDebounceRef.current = setTimeout(() => {
			currentSearchRef.current = value;
			setPage(1);
			setHasMore(true);
			fetchCallers(1, value, true);
		}, 400);
	};

	const handleListScroll = useCallback(
		(e: React.UIEvent<HTMLUListElement>) => {
			const el = e.currentTarget;
			const nearBottom =
				el.scrollHeight - el.scrollTop - el.clientHeight < 60;
			if (nearBottom && hasMore && !loadingMore && !loading) {
				const nextPage = page + 1;
				setPage(nextPage);
				fetchCallers(nextPage, currentSearchRef.current, false);
			}
		},
		[hasMore, loadingMore, loading, page, fetchCallers]
	);

	useEffect(() => {
		return () => {
			if (searchDebounceRef.current)
				clearTimeout(searchDebounceRef.current);
		};
	}, []);

	return (
		<Select
			multiple
			size="small"
			value={callerFilter}
			onChange={e => onChange(e.target.value as string[])}
			displayEmpty
			open={open}
			onOpen={handleOpen}
			onClose={() => {
				setOpen(false);
				setCallerSearch("");
			}}
			sx={{ flex: 1, minWidth: 120, fontSize: 13 }}
			MenuProps={{
				PaperProps: {
					sx: {
						maxWidth: 220,
						maxHeight: 320,
						overflowY: "hidden",
						display: "flex",
						flexDirection: "column",
					},
				},
			}}
			renderValue={selected =>
				selected.length === 0 ? (
					<Typography fontSize={13}>All Callers</Typography>
				) : (
					<Typography fontSize={13}>
						{selected.length} Caller
						{selected.length > 1 ? "s" : ""} selected
					</Typography>
				)
			}
		>
			<MenuItem value="unassigned" sx={{ py: 0.5 }}>
				<Checkbox
					checked={callerFilter.includes("unassigned")}
					size="small"
					sx={{ p: 0, mr: 1 }}
				/>
				<Typography fontSize={13}>No Caller Assigned</Typography>
			</MenuItem>

			<Divider sx={{ my: 0.5 }} />

			<Box sx={{ px: 1, py: 0.5 }}>
				<TextField
					size="small"
					placeholder="Search caller..."
					value={callerSearch}
					onChange={e => handleSearchChange(e.target.value)}
					onKeyDown={e => e.stopPropagation()}
					fullWidth
					slotProps={{
						input: {
							startAdornment: (
								<InputAdornment position="start">
									<SearchIcon
										sx={{
											fontSize: 15,
											color: "text.secondary",
										}}
									/>
								</InputAdornment>
							),
							endAdornment: loading ? (
								<InputAdornment position="end">
									<CircularProgress size={13} />
								</InputAdornment>
							) : null,
						},
					}}
				/>
			</Box>

			{loading ? (
				<Box
					sx={{
						display: "flex",
						justifyContent: "center",
						py: 2,
					}}
				>
					<CircularProgress size={18} />
				</Box>
			) : callers.length === 0 ? (
				<MenuItem disabled sx={{ py: 0.5 }}>
					<Typography fontSize={13} color="text.secondary">
						No callers found
					</Typography>
				</MenuItem>
			) : (
				<Box
					component="ul"
					onScroll={handleListScroll}
					sx={{
						listStyle: "none",
						m: 0,
						p: 0,
						overflowY: "auto",
						maxHeight: 180,
					}}
				>
					{callers.map(caller => (
						<MenuItem
							key={caller._id}
							value={caller._id}
							sx={{ py: 0.5 }}
							onClick={() => {
								const already = callerFilter.includes(
									caller._id
								);
								onChange(
									already
										? callerFilter.filter(
												id => id !== caller._id
											)
										: [...callerFilter, caller._id]
								);
							}}
						>
							<Checkbox
								checked={callerFilter.includes(caller._id)}
								size="small"
								sx={{ p: 0, mr: 1 }}
							/>
							<Typography
								fontSize={13}
								noWrap
								sx={{ textTransform: "capitalize" }}
							>
								{getCallerLabel(caller)}
							</Typography>
						</MenuItem>
					))}
					{loadingMore && (
						<Box
							sx={{
								display: "flex",
								justifyContent: "center",
								py: 1,
							}}
						>
							<CircularProgress size={16} />
						</Box>
					)}
				</Box>
			)}
		</Select>
	);
});

const defaultLeadFilters = {
	searchTerm: "",
	streamFilter: "All",
	classFilter: "All",
	statusFilter: "All",
	callerFilter: [] as string[],
};

function CampaignLeads() {
	const { id } = useParams<{ id: string }>();
	const { showNotification } = useNotification();
	const { user } = useAuth();
	const access = getAccess(user!);

	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down("sm")); // < 600px
	const isTablet = useMediaQuery(theme.breakpoints.down("md")); // < 900px

	const [campaign, setCampaign] = useState<Campaign | null>(null);
	const [campaignLoading, setCampaignLoading] = useState(true);

	const { activeStages, setActiveStage: setStoredActiveStage } =
		useFilterStore();

	const [stageCounts, setStageCounts] = useState([0, 0, 0]);
	const [activeStage, setActiveStage] = useState(
		() => activeStages[id!] ?? 0
	);

	const [leads, setLeads] = useState<LeadRow[]>([]);
	const [leadsLoading, setLeadsLoading] = useState(false);
	const [totalLeads, setTotalLeads] = useState(0);
	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{
			page: 0,
			pageSize: 10,
		}
	);

	const [selectedRows, setSelectedRows] =
		useState<GridRowSelectionModel>(getEmptySelection());
	const [assignCallerDialogOpen, setAssignCallerDialogOpen] = useState(false);
	const [selectedCallerIds, setSelectedCallerIds] = useState<string[]>([]);
	const [callerSearchTerm, setCallerSearchTerm] = useState("");

	const [dialogCallers, setDialogCallers] = useState<
		CampaignAssignedCaller[]
	>([]);
	const [dialogCallersLoading, setDialogCallersLoading] = useState(false);

	const fetchDialogCallers = useCallback(async () => {
		if (!id) return;
		setDialogCallersLoading(true);
		try {
			const res = await apiClient.get(`/api/campaigns/${id}/callers`, {
				params: { all: "true" },
			});
			const data: CampaignAssignedCaller[] = Array.isArray(res.data?.data)
				? res.data.data
				: [];
			setDialogCallers(data);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setDialogCallersLoading(false);
		}
	}, [id]);

	const [leadCache, setLeadCache] = useState<Record<string, LeadRow>>({});
	const [actionsMenuAnchor, setActionsMenuAnchor] =
		useState<null | HTMLElement>(null);
	const [actionLoading, setActionLoading] = useState(false);
	const [leadsRefreshKey, setLeadsRefreshKey] = useState(0);
	const [rowMenuAnchor, setRowMenuAnchor] = useState<null | HTMLElement>(
		null
	);
	const [activeMenuRow, setActiveMenuRow] = useState<LeadRow | null>(null);
	const [editLeadOpen, setEditLeadOpen] = useState(false);
	const [editLeadMode, setEditLeadMode] = useState<"edit" | "call-log">(
		"edit"
	);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
	const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
	const ignoreNextSelectionChangeRef = useRef(false);
	const selectionIgnoreTimerRef = useRef<ReturnType<
		typeof setTimeout
	> | null>(null);

	menuHandlerRef.current = (anchor, row) => {
		setRowMenuAnchor(anchor);
		setActiveMenuRow(row);
	};
	const [previewLead, setPreviewLead] = useState<string | null>(null);

	const { filters, setFilters, resetFilters } = usePageFilters(
		`leads-${id}-${activeStage}`,
		defaultLeadFilters
	);

	useEffect(() => {
		if (
			id &&
			activeStages[id] !== undefined &&
			activeStages[id] !== activeStage
		) {
			setActiveStage(activeStages[id]);
		}
	}, [activeStages, id, activeStage]);

	const searchTerm = filters.searchTerm ?? "";
	const streamFilter = filters.streamFilter ?? "All";
	const classFilter = filters.classFilter ?? "All";
	const statusFilter = filters.statusFilter ?? "All";
	const stableEmptyArray = useRef<string[]>([]);

	const callerFilter = useMemo(() => {
		const cf = filters.callerFilter as string[] | undefined;
		if (!cf || cf.length === 0) return stableEmptyArray.current;
		return cf;
	}, [filters.callerFilter]);

	const [debouncedSearch, setDebouncedSearch] = useState("");

	const setSearchTerm = (v: string) => setFilters({ searchTerm: v });
	const setStreamFilter = (v: string) => setFilters({ streamFilter: v });
	const setClassFilter = (v: string) => setFilters({ classFilter: v });
	const setStatusFilter = (v: string) => setFilters({ statusFilter: v });
	const setCallerFilter = (v: string[]) => setFilters({ callerFilter: v });

	const hasActiveFilters =
		searchTerm !== "" ||
		streamFilter !== "All" ||
		classFilter !== "All" ||
		statusFilter !== "All" ||
		callerFilter.length > 0;

	const columns: GridColDef[] = [
		{
			field: "studentName",
			headerName: "Student Name",
			flex: 1,
			minWidth: 140,
			renderCell: params => {
				const name =
					[
						params.row.firstName,
						params.row.middleName,
						params.row.lastName,
					]
						.filter(Boolean)
						.join(" ") || "";
				const hasCallerAssigned = Boolean(
					params.row.assignedCaller?.firstName
				);
				return (
					<Stack
						direction="row"
						alignItems="center"
						spacing={0.75}
						title={name}
						sx={{
							width: "100%",
							height: "100%",
							overflow: "hidden",
						}}
					>
						<Typography
							variant="body2"
							noWrap
							onClick={e => {
								e.stopPropagation();
								setPreviewLead(params.row.leadId);
							}}
							sx={{
								minWidth: 0,
								flex: 1,
								cursor: "pointer",
								color: "primary.main",
								"&:hover": { textDecoration: "underline" },
								textTransform: "capitalize",
							}}
						>
							{name}
						</Typography>
						{hasCallerAssigned && access.isAdmin && (
							<Tooltip title="Caller Assigned">
								<CallIcon
									sx={{
										fontSize: 16,
										color: "success.main",
										flexShrink: 0,
									}}
								/>
							</Tooltip>
						)}
					</Stack>
				);
			},
		},
		{
			field: "callLogs",
			headerName: "Add Call Logs",
			width: 110,
			sortable: false,
			filterable: false,
			disableColumnMenu: true,
			align: "center",
			headerAlign: "center",
			renderCell: params => (
				<Box
					sx={{
						width: "100%",
						height: "100%",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
					}}
				>
					<Tooltip title="Add Call Log">
						<IconButton
							size="small"
							color="primary"
							onClick={e => {
								e.stopPropagation();

								setActiveMenuRow(params.row);

								setEditLeadMode("call-log");

								setEditLeadOpen(true);
							}}
						>
							<AddIcCallOutlinedIcon fontSize="small" />
						</IconButton>
					</Tooltip>
				</Box>
			),
		},
		{
			field: "city",
			headerName: "City",
			flex: 1,
			minWidth: 120,
			valueGetter: (_, row) => row.city || "-",
		},
		{ field: "class", headerName: "Class", width: 120 },
		{ field: "stream", headerName: "Stream", flex: 1, minWidth: 120 },
		{
			field: "leadStatus",
			headerName: "Status",
			flex: 0.8,
			minWidth: 160,
			renderCell: params => {
				const statusLabel = callingStatusNumToStr[params.value] ?? "-";
				return (
					<Tooltip title={statusLabel}>
						<Chip
							label={statusLabel}
							color={leadStatusColor(params.value)}
							size="small"
							sx={{
								width: 124,
								justifyContent: "center",
								"& .MuiChip-label": {
									display: "block",
									width: "100%",
									textAlign: "center",
									overflow: "hidden",
									textOverflow: "ellipsis",
									whiteSpace: "nowrap",
								},
							}}
						/>
					</Tooltip>
				);
			},
		},
		...(access.isCaller
			? [
					{
						field: "stage",
						headerName: "Stage",
						width: 100,
						valueGetter: (_: unknown, row: LeadRow) =>
							`Stage ${row.stage ?? 1}`,
					},
				]
			: []),
		{
			field: "studentMobile",
			headerName: "Student Mobile",
			flex: 1,
			minWidth: 120,
			valueGetter: (_: unknown, row: Record<string, string>) =>
				row.studentMobile || "-",
		},
		{
			field: "parentMobile",
			headerName: "Parent Mobile",
			flex: 1,
			minWidth: 120,
			valueGetter: (_: unknown, row: Record<string, string>) =>
				row.parentMobile || "-",
		},
		{
			field: "whatsappNumber",
			headerName: "WhatsApp",
			flex: 1,
			minWidth: 120,
			valueGetter: (_: unknown, row: Record<string, string>) =>
				row.whatsappNumber || "-",
		},
		...(access.isAdmin
			? [
					{
						field: "assignedCaller",
						headerName: "Assigned Caller",
						flex: 1,
						minWidth: 140,
						renderCell: (params: GridRenderCellParams) => {
							const caller = params.row.assignedCaller;
							return (
								<Box
									sx={{
										display: "flex",
										alignItems: "center",
										height: "100%",
									}}
								>
									{caller?.firstName ? (
										<Tooltip
											title={caller.email}
											placement="bottom"
										>
											<Typography
												variant="body2"
												sx={{
													textTransform: "capitalize",
												}}
											>
												{[
													caller.firstName,
													caller.lastName,
												]
													.filter(Boolean)
													.join(" ")}
											</Typography>
										</Tooltip>
									) : (
										<Typography
											variant="body2"
											color="text.secondary"
										>
											Unassigned
										</Typography>
									)}
								</Box>
							);
						},
					},
				]
			: []),
		{
			field: "actions",
			headerName: "Actions",
			width: 80,
			sortable: false,
			disableColumnMenu: true,
			renderCell: params => (
				<IconButton
					size="small"
					onClick={e => {
						e.stopPropagation();
						menuHandlerRef.current?.(e.currentTarget, params.row);
					}}
				>
					<MoreVertIcon fontSize="small" />
				</IconButton>
			),
		},
	];

	const currentPageRowIds = useMemo(
		() => new Set(leads.map(l => l._id)),
		[leads]
	);
	const selectedLeadCount =
		selectedRows.type === "exclude"
			? leads.length - selectedRows.ids.size
			: selectedRows.ids.size;
	const selectedLeadIds = useMemo(() => {
		if (selectedRows.type === "exclude") {
			return leads
				.map(lead => lead._id)
				.filter(leadId => !selectedRows.ids.has(leadId));
		}
		return Array.from(selectedRows.ids) as string[];
	}, [selectedRows, leads]);
	const selectedLeads = useMemo(
		() =>
			selectedLeadIds
				.map(leadId => leadCache[leadId])
				.filter((lead): lead is LeadRow => Boolean(lead)),
		[selectedLeadIds, leadCache]
	);

	const sidebarOpen = selectedLeadCount > 0;

	const handleAssignCallerDialogClose = () => {
		setAssignCallerDialogOpen(false);
		setSelectedCallerIds([]);
		setCallerSearchTerm("");
	};

	const clearLeadSelection = () => {
		ignoreNextSelectionChangeRef.current = true;
		if (selectionIgnoreTimerRef.current) {
			clearTimeout(selectionIgnoreTimerRef.current);
		}
		selectionIgnoreTimerRef.current = setTimeout(() => {
			ignoreNextSelectionChangeRef.current = false;
			selectionIgnoreTimerRef.current = null;
		}, 300);
		setSelectedRows(getEmptySelection());
		setMobileDrawerOpen(false);
	};

	const handleClearSelection = () => {
		clearLeadSelection();
	};

	const handleClearFilters = () => {
		resetFilters();
	};

	const handleRemoveLead = (leadId: string) => {
		setSelectedRows(prev => {
			const newIds = new Set(prev.ids);
			newIds.delete(leadId);
			return { type: "include", ids: newIds };
		});
	};

	const handleAssignCaller = async () => {
		const targetIds = activeMenuRow ? [activeMenuRow._id] : selectedLeadIds;
		const callerId = selectedCallerIds[0];

		if (!callerId || targetIds.length === 0) return;

		setActionLoading(true);
		try {
			const res = await apiClient.patch("/api/lead/assign-caller", {
				leadIds: targetIds,
				callerId,
				campaignId: id,
				stage: activeStage + 1,
			});

			showNotification(
				res.data.message,
				res.data.success ? "success" : "warning"
			);

			handleAssignCallerDialogClose();
			clearLeadSelection();
			setActiveMenuRow(null);

			setLeadsRefreshKey(prev => prev + 1);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setActionLoading(false);
		}
	};

	const handleMoveSelectedLeads = async () => {
		if (selectedLeadIds.length === 0) return;

		setActionLoading(true);
		try {
			const res = await apiClient.patch("/api/lead/move-stage", {
				leadIds: selectedLeadIds,
				currentStage: activeStage + 1,
				campaignId: id,
			});

			showNotification(res.data.message, "success");

			clearLeadSelection();
			const countsRes = await apiClient.get(
				`/api/lead/stage-counts/${id}`
			);
			setStageCounts(countsRes.data.data ?? [0, 0, 0]);

			setLeadsRefreshKey(prev => prev + 1);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setActionLoading(false);
		}
	};

	const handleMoveLeadsBack = async () => {
		if (selectedLeadIds.length === 0) return;

		setActionLoading(true);
		try {
			const res = await apiClient.patch("/api/lead/move-stage-back", {
				leadIds: selectedLeadIds,
				currentStage: activeStage + 1,
				campaignId: id,
			});

			showNotification(res.data.message, "success");

			clearLeadSelection();

			const countsRes = await apiClient.get(
				`/api/lead/stage-counts/${id}`
			);
			setStageCounts(countsRes.data.data ?? [0, 0, 0]);

			setLeadsRefreshKey(prev => prev + 1);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setActionLoading(false);
		}
	};

	const handleRowSelectionChange = (nextSelection: GridRowSelectionModel) => {
		if (ignoreNextSelectionChangeRef.current) {
			ignoreNextSelectionChangeRef.current = false;
			if (selectionIgnoreTimerRef.current) {
				clearTimeout(selectionIgnoreTimerRef.current);
				selectionIgnoreTimerRef.current = null;
			}
			return;
		}

		if (nextSelection.type === "exclude") {
			const currentPageSelectedIds = leads
				.map(lead => lead._id)
				.filter(leadId => !nextSelection.ids.has(leadId));

			setSelectedRows(prevSelection => {
				const mergedIds = new Set(prevSelection.ids);

				currentPageRowIds.forEach(id => {
					if (currentPageSelectedIds.includes(id)) {
						mergedIds.add(id);
					} else {
						mergedIds.delete(id);
					}
				});

				return {
					type: "include",
					ids: mergedIds,
				};
			});
			return;
		}

		setSelectedRows(prevSelection => {
			if (prevSelection.type === "exclude") {
				return nextSelection;
			}

			const mergedIds = new Set(prevSelection.ids);

			currentPageRowIds.forEach(id => {
				if (nextSelection.ids.has(id)) {
					mergedIds.add(id);
				} else {
					mergedIds.delete(id);
				}
			});

			return {
				type: "include",
				ids: mergedIds,
			};
		});
	};

	useEffect(() => {
		const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
		return () => clearTimeout(t);
	}, [searchTerm]);

	useEffect(
		() => () => {
			if (selectionIgnoreTimerRef.current) {
				clearTimeout(selectionIgnoreTimerRef.current);
			}
		},
		[]
	);

	useEffect(() => {
		setPaginationModel(prev => {
			if (prev.page === 0) return prev;
			return { ...prev, page: 0 };
		});
	}, [
		debouncedSearch,
		streamFilter,
		classFilter,
		statusFilter,
		callerFilter,
		leadsRefreshKey,
	]);

	const isFirstRender = useRef(true);

	useEffect(() => {
		if (isFirstRender.current) {
			isFirstRender.current = false;
			return;
		}
		setPaginationModel(prev => ({ ...prev, page: 0 }));
		setDebouncedSearch("");
		clearLeadSelection();
		setLeadCache({});
	}, [activeStage]);

	useEffect(() => {
		if (!id) return;
		const init = async () => {
			setCampaignLoading(true);
			try {
				if (access.isAdmin) {
					const [campaignRes, countsRes] = await Promise.all([
						apiClient.get(`/api/campaigns/${id}`),
						apiClient.get(`/api/lead/stage-counts/${id}`),
					]);
					setCampaign(campaignRes.data.data);
					setStageCounts(countsRes.data.data ?? [0, 0, 0]);
				} else {
					const campaignRes = await apiClient.get(
						`/api/campaigns/${id}`
					);
					setCampaign(campaignRes.data.data);
				}
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setCampaignLoading(false);
			}
		};
		init();
	}, [id]);

	useEffect(() => {
		if (!id) return;
		const fetchLeads = async () => {
			setLeadsLoading(true);
			try {
				const params: Record<string, string | number> = {
					page: paginationModel.page + 1,
					limit: paginationModel.pageSize,
					...(access.isAdmin ? { stage: activeStage + 1 } : {}),
				};

				if (debouncedSearch) params.search = debouncedSearch;
				if (streamFilter !== "All") params.stream = streamFilter;
				if (classFilter !== "All") params.class = classFilter;
				if (statusFilter !== "All") params.leadStatus = statusFilter;
				if (access.isAdmin && callerFilter.length > 0)
					params.callerIds = callerFilter.join(",");

				const res = await apiClient.get(`/api/lead/campaign/${id}`, {
					params,
				});
				const newLeads: LeadRow[] = res.data.data;

				setLeads(newLeads);
				setTotalLeads(res.data.pagination.total);

				setLeadCache(prev => {
					const next = { ...prev };
					newLeads.forEach(lead => {
						next[lead._id] = lead;
					});
					return next;
				});
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLeadsLoading(false);
			}
		};
		fetchLeads();
	}, [
		id,
		paginationModel,
		debouncedSearch,
		streamFilter,
		classFilter,
		activeStage,
		statusFilter,
		callerFilter,
		leadsRefreshKey,
	]);

	const handleDeleteLead = async () => {
		if (!activeMenuRow) return;

		setDeleteLoading(true);
		try {
			await apiClient.delete(
				`/api/lead/delete-lead/${activeMenuRow._id}`
			);

			showNotification("Lead deleted successfully", "success");

			setDeleteDialogOpen(false);
			setActiveMenuRow(null);
			setLeadCache({});

			const countsRes = await apiClient.get(
				`/api/lead/stage-counts/${id}`
			);
			setStageCounts(countsRes.data.data ?? [0, 0, 0]);

			setPaginationModel(prev => ({ ...prev, page: 0 }));
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setDeleteLoading(false);
		}
	};

	const handleDeleteSelectedLeads = async () => {
		if (selectedLeadIds.length === 0) return;

		setActionLoading(true);
		try {
			await apiClient.delete("/api/lead/delete-leads", {
				data: {
					leadIds: selectedLeadIds,
					campaignId: id,
				},
			});

			showNotification(
				`${selectedLeadIds.length} lead(s) deleted successfully`,
				"success"
			);

			setBulkDeleteDialogOpen(false);
			clearLeadSelection();
			setLeadCache({});

			const countsRes = await apiClient.get(
				`/api/lead/stage-counts/${id}`
			);
			setStageCounts(countsRes.data.data ?? [0, 0, 0]);

			setPaginationModel(prev => ({ ...prev, page: 0 }));
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setActionLoading(false);
		}
	};

	//Selected Leads Panel (shared content for sidebar & bottom drawer)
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
						disabled={actionLoading}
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

			<Menu
				anchorEl={actionsMenuAnchor}
				open={Boolean(actionsMenuAnchor)}
				onClose={() => setActionsMenuAnchor(null)}
				slotProps={{
					paper: {
						elevation: 3,
						sx: {
							borderRadius: 1,
							minWidth: 200,
							mt: 2,
						},
					},
				}}
			>
				{activeStage < 2 && (
					<MenuItem
						onClick={() => {
							handleMoveSelectedLeads();
							setActionsMenuAnchor(null);
						}}
					>
						<ArrowForwardIcon
							fontSize="small"
							sx={{ mr: 1.5, color: "text.secondary" }}
						/>
						<Typography fontSize={14}>
							{activeStage === 0
								? "Move to In Progress"
								: "Move to Qualified"}
						</Typography>
					</MenuItem>
				)}

				{activeStage > 0 && (
					<MenuItem
						onClick={() => {
							handleMoveLeadsBack();
							setActionsMenuAnchor(null);
						}}
					>
						<ArrowBackIcon
							fontSize="small"
							sx={{ mr: 1.5, color: "text.secondary" }}
						/>
						<Typography fontSize={14}>
							{activeStage === 1
								? "Move back to New Leads"
								: "Move back to In Progress"}
						</Typography>
					</MenuItem>
				)}

				<MenuItem
					onClick={() => {
						setSelectedCallerIds([]);
						setCallerSearchTerm("");
						setAssignCallerDialogOpen(true);
						fetchDialogCallers();
						setActionsMenuAnchor(null);
					}}
				>
					<PersonAddAlt1Icon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>
					<Typography fontSize={14}>Assign Caller</Typography>
				</MenuItem>
				<MenuItem
					onClick={() => {
						setBulkDeleteDialogOpen(true);
						setActionsMenuAnchor(null);
					}}
					sx={{ color: "error.main" }}
				>
					<DeleteIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "error.main" }}
					/>
					<Typography fontSize={14} color="error">
						Delete All
					</Typography>
				</MenuItem>
			</Menu>

			<Divider sx={{ mb: 2 }} />

			<Stack spacing={1} sx={{ flex: 1, overflowY: "auto" }}>
				{selectedLeads.map(lead => (
					<Box
						key={lead._id}
						sx={{
							px: 1.5,
							py: 1.25,
							borderRadius: 2,
							border: "1px solid",
							borderColor: "divider",
							bgcolor: "background.default",
						}}
					>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={0.5}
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
								{getLeadName(lead) || lead._id}
							</Typography>
							<Chip
								size="small"
								label={
									callingStatusNumToStr[
										lead.leadStatus ?? 0
									] ?? "-"
								}
								color={leadStatusColor(lead.leadStatus ?? 0)}
								sx={{ fontSize: 11, height: 20, flexShrink: 0 }}
							/>
							<IconButton
								size="small"
								onClick={() => handleRemoveLead(lead._id)}
								sx={{ ml: 0.5, p: 0.3 }}
							>
								<CloseIcon sx={{ fontSize: 14 }} />
							</IconButton>
						</Stack>
						<Typography
							variant="caption"
							color="text.secondary"
							sx={{
								display: "flex",
								alignItems: "center",
								gap: 0.5,
							}}
						>
							{lead.studentMobile ||
								lead.parentMobile ||
								lead.whatsappNumber}
						</Typography>
						<Stack
							direction="row"
							alignItems="center"
							spacing={0.5}
							mt={0.3}
						>
							<PersonIcon
								sx={{ fontSize: 12, color: "text.secondary" }}
							/>
							<Typography
								variant="caption"
								color="text.secondary"
								sx={{ textTransform: "capitalize" }}
							>
								{lead.assignedCaller?.firstName
									? [
											lead.assignedCaller.firstName,
											lead.assignedCaller.lastName,
										]
											.filter(Boolean)
											.join(" ")
									: "Unassigned"}
							</Typography>
						</Stack>
					</Box>
				))}
			</Stack>

			<Divider sx={{ mt: 2, mb: 1.5 }} />

			<Button
				variant="outlined"
				fullWidth
				sx={{ borderRadius: 2 }}
				onClick={handleClearSelection}
			>
				Clear Selection
			</Button>
		</Box>
	);

	if (campaignLoading) return <FullScreenLoader />;

	return (
		<Stack
			sx={{
				height: "100%",
				overflow: "hidden",
				paddingRight:
					access.isAdmin && sidebarOpen && !isMobile ? "320px" : 0,
				paddingBottom:
					access.isAdmin && sidebarOpen && isMobile ? "64px" : 0,
			}}
		>
			<Typography
				variant={isMobile ? "h6" : "h5"}
				fontWeight={600}
				noWrap
				sx={{
					mb: 0.5,
					whiteSpace: "pre-wrap",
					wordBreak: "break-word",
				}}
			>
				{campaign?.campaignName}
			</Typography>

			{access.isAdmin && (
				<Tabs
					value={activeStage}
					onChange={(_e, val) => {
						setActiveStage(val);
						setStoredActiveStage(id!, val);
					}}
					variant={isTablet ? "scrollable" : "standard"}
					scrollButtons={isTablet ? "auto" : false}
					allowScrollButtonsMobile
					sx={{
						borderBottom: 1,
						borderColor: "divider",
						mb: 2,
						flexShrink: 0,
					}}
				>
					{STAGES.map((stage, i) => (
						<Tab
							key={stage.label}
							label={
								isMobile
									? `S${i + 1} (${stageCounts[i]})`
									: `Stage ${i + 1} - ${stage.label} (${stageCounts[i]})`
							}
							sx={{
								fontWeight: 400,
								textTransform: "none",
								fontSize: isMobile ? 12 : 14,
								minWidth: isMobile ? 60 : 160,
								px: isMobile ? 1 : 2,
							}}
						/>
					))}
				</Tabs>
			)}

			<Box
				sx={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					flexDirection: "row",
					overflow: "hidden",
				}}
			>
				<Box
					sx={{
						flex: 1,
						minWidth: 0,
						minHeight: 0,
						display: "flex",
						flexDirection: "column",
						transition: "padding-right 0.25s ease",
					}}
				>
					<Card
						variant="outlined"
						sx={{ mb: 2, borderColor: "divider", flexShrink: 0 }}
					>
						<Stack
							direction="row"
							alignItems="center"
							gap={1}
							px={isMobile ? 1.5 : 2}
							py={1.5}
							flexWrap="wrap"
						>
							<Stack
								direction="row"
								alignItems="center"
								gap={1}
								flexShrink={0}
							>
								<FilterListIcon
									fontSize="small"
									sx={{ color: "text.secondary" }}
								/>
								<Typography
									variant="body2"
									color="text.secondary"
									fontWeight={500}
								>
									Filters:
								</Typography>
							</Stack>

							<Box
								sx={{
									width: "1px",
									height: 20,
									bgcolor: "divider",
									flexShrink: 0,
									display: { xs: "none", sm: "block" },
								}}
							/>

							<TextField
								placeholder={
									isMobile
										? "Search..."
										: "Search by name or mobile..."
								}
								value={searchTerm}
								onChange={e => setSearchTerm(e.target.value)}
								size="small"
								sx={{
									flex: 1,
									minWidth: isMobile ? 100 : 180,
								}}
								slotProps={{
									input: {
										startAdornment: (
											<InputAdornment position="start">
												<SearchIcon
													fontSize="small"
													sx={{
														color: "text.secondary",
													}}
												/>
											</InputAdornment>
										),
									},
								}}
							/>

							<Select
								size="small"
								value={streamFilter}
								onChange={e => setStreamFilter(e.target.value)}
								sx={{ flex: 1, minWidth: 100, fontSize: 13 }}
							>
								<MenuItem value="All">
									<Typography fontSize={13}>
										All Streams
									</Typography>
								</MenuItem>
								{["Science", "Commerce", "Arts"].map(s => (
									<MenuItem key={s} value={s}>
										<Typography fontSize={13}>
											{s}
										</Typography>
									</MenuItem>
								))}
							</Select>

							<Select
								size="small"
								value={classFilter}
								onChange={e => setClassFilter(e.target.value)}
								sx={{ flex: 1, minWidth: 90, fontSize: 13 }}
							>
								<MenuItem value="All">
									<Typography fontSize={13}>
										All Classes
									</Typography>
								</MenuItem>
								{["11", "12"].map(c => (
									<MenuItem key={c} value={c}>
										<Typography fontSize={13}>
											Class {c}
										</Typography>
									</MenuItem>
								))}
							</Select>

							<Select
								size="small"
								value={statusFilter}
								onChange={e => setStatusFilter(e.target.value)}
								sx={{ flex: 1, minWidth: 110, fontSize: 13 }}
								MenuProps={{
									PaperProps: {
										sx: {
											maxHeight: 260,
											overflowY: "auto",
										},
									},
								}}
							>
								<MenuItem value="All">
									<Typography fontSize={13}>
										All Status
									</Typography>
								</MenuItem>
								{Object.entries(callingStatusNumToStr).map(
									([num, label]) => (
										<MenuItem key={num} value={num}>
											<Typography fontSize={13}>
												{label}
											</Typography>
										</MenuItem>
									)
								)}
							</Select>

							{access.isAdmin && (
								<CallerFilterSelect
									callerFilter={callerFilter}
									campaignId={id}
									onChange={setCallerFilter}
								/>
							)}
							{hasActiveFilters && (
								<Button
									size="small"
									variant="outlined"
									color="error"
									onClick={handleClearFilters}
									sx={{
										flexShrink: 0,
										whiteSpace: "nowrap",
										fontSize: 12,
										px: 1.5,
									}}
								>
									Clear Filters
								</Button>
							)}
						</Stack>
					</Card>

					<Box sx={{ flex: 1, minHeight: 0 }}>
						<DataGrid
							rows={leads}
							columns={columns}
							getRowId={row => row._id}
							rowCount={totalLeads}
							paginationMode="server"
							paginationModel={paginationModel}
							onPaginationModelChange={setPaginationModel}
							pageSizeOptions={[10, 25, 50]}
							loading={leadsLoading}
							autoHeight={false}
							{...(access.isAdmin
								? {
										checkboxSelection: true,
										disableRowSelectionOnClick: true,
										rowSelectionModel: selectedRows,
										onRowSelectionModelChange:
											handleRowSelectionChange,
									}
								: {})}
							sx={{
								height: "100%",
								"& .MuiDataGrid-footerContainer": {
									zIndex: 4,
								},
								// "& .MuiDataGrid-virtualScroller": {
								// 	overflowX: "auto",
								// },
							}}
							slots={{
								noRowsOverlay: () => (
									<NoRowsOverlay
										icon={PeopleAltOutlinedIcon}
										primaryMessage="No leads found"
										secondaryMessage={
											hasActiveFilters
												? "No leads match your filters."
												: "No leads have been added to this campaign yet."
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
				</Box>

				{access.isAdmin && !isMobile && (
					<Box
						sx={{
							position: "fixed",
							top: 81,
							right: 0,
							bottom: 0,
							width: sidebarOpen ? 320 : 0,
							overflow: "hidden",
							flexShrink: 0,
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
			</Box>

			{access.isAdmin && isMobile && sidebarOpen && (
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
							onClick={handleClearSelection}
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

			{access.isAdmin && isMobile && (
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

			{access.isAdmin && (
				<Dialog
					open={assignCallerDialogOpen}
					onClose={handleAssignCallerDialogClose}
					fullWidth
					maxWidth="xs"
					slotProps={{
						paper: {
							sx: {
								borderRadius: 2,
								width: "100%",
								maxWidth: 460,
								px: { xs: 0.25, sm: 0.5 },
								py: 0.5,
							},
						},
					}}
				>
					<DialogTitle
						sx={{
							fontSize: 20,
							fontWeight: 500,
							pb: 1,
							pt: 2,
							px: 2.5,
						}}
					>
						Assign Caller
					</DialogTitle>
					<DialogContent
						sx={{ pt: "8px !important", px: 2.5, pb: 1.5 }}
					>
						<Typography
							variant="body1"
							color="text.secondary"
							sx={{ mb: 2, fontSize: 15 }}
						>
							Assign a caller to selected leads
						</Typography>
						<Autocomplete
							multiple
							options={dialogCallers.filter(
								c => !selectedCallerIds.includes(c._id)
							)}
							loading={dialogCallersLoading}
							disableCloseOnSelect
							filterSelectedOptions
							inputValue={callerSearchTerm}
							noOptionsText={
								dialogCallersLoading
									? "Loading..."
									: "No caller found"
							}
							onClose={() => setCallerSearchTerm("")}
							value={[
								...dialogCallers.filter(c =>
									selectedCallerIds.includes(c._id)
								),
								...(activeMenuRow?.assignedCaller?._id &&
								selectedCallerIds.includes(
									activeMenuRow.assignedCaller._id
								) &&
								!dialogCallers.some(
									c =>
										c._id ===
										activeMenuRow.assignedCaller!._id
								)
									? [
											activeMenuRow.assignedCaller as CampaignAssignedCaller,
										]
									: []),
							]}
							onInputChange={(_, value, reason) => {
								if (reason === "input" || reason === "clear") {
									setCallerSearchTerm(value);
								}
							}}
							onChange={(
								_,
								selectedCallers: CampaignAssignedCaller[]
							) => {
								const latest =
									selectedCallers[selectedCallers.length - 1];
								setSelectedCallerIds(
									latest ? [latest._id] : []
								);
							}}
							getOptionLabel={option => getCallerLabel(option)}
							isOptionEqualToValue={(option, value) =>
								option._id === value._id
							}
							filterOptions={options => options}
							renderOption={(renderProps, option) => (
								<li {...renderProps} key={option._id}>
									<Tooltip
										title={
											option.email ||
											"Email not available"
										}
										placement="right"
									>
										<span>{getCallerLabel(option)}</span>
									</Tooltip>
								</li>
							)}
							renderTags={(value, getTagProps) =>
								(value as CampaignAssignedCaller[]).map(
									(option, index) => {
										const { key, ...tagProps } =
											getTagProps({ index });
										return (
											<Tooltip
												key={key}
												title={
													option.email ||
													"Email not available"
												}
												placement="top"
											>
												<span>
													<Chip
														{...tagProps}
														label={getCallerLabel(
															option
														)}
														size="small"
														sx={{
															borderRadius: `${(theme.shape.borderRadius as number) - 2}px`,
															fontSize:
																theme.typography
																	.body2
																	.fontSize,
														}}
													/>
												</span>
											</Tooltip>
										);
									}
								)
							}
							renderInput={params => (
								<TextField
									{...params}
									label="Select Caller"
									placeholder="Search by name or email"
									size="small"
									helperText={
										dialogCallersLoading
											? "Loading active callers..."
											: "Search and select active callers"
									}
									slotProps={{
										input: {
											...params.InputProps,
											endAdornment: (
												<>
													{dialogCallersLoading ? (
														<CircularProgress
															color="inherit"
															size={16}
														/>
													) : null}
													{
														params.InputProps
															.endAdornment
													}
												</>
											),
										},
									}}
								/>
							)}
							slotProps={{
								popper: {
									sx: {
										zIndex: theme => theme.zIndex.modal + 2,
									},
								},
								paper: {
									elevation: 6,
									sx: {
										mt: 0.5,
										borderRadius: 1.5,
										maxHeight: 220,
										overflow: "hidden",
									},
								},
								listbox: { sx: { maxHeight: 220 } },
							}}
							sx={{ mt: theme.spacing(1) }}
						/>
					</DialogContent>
					<DialogActions sx={{ px: 2.5, pb: 2, pt: 0.5 }}>
						<Button onClick={handleAssignCallerDialogClose}>
							Cancel
						</Button>
						<Button
							variant="contained"
							disableElevation
							disabled={
								selectedCallerIds.length === 0 || actionLoading
							}
							onClick={handleAssignCaller}
						>
							{actionLoading ? "Assigning..." : "Assign"}
						</Button>
					</DialogActions>
				</Dialog>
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
					paper: { elevation: 3, sx: { minWidth: 150 } },
				}}
			>
				<MenuItem
					onClick={() => {
						setEditLeadMode("call-log");
						setEditLeadOpen(true);
						setRowMenuAnchor(null);
					}}
				>
					<CallIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>
					<Typography fontSize={14}>Add Call Log</Typography>
				</MenuItem>

				<MenuItem
					onClick={() => {
						setEditLeadMode("edit");
						setEditLeadOpen(true);
						setRowMenuAnchor(null);
					}}
				>
					<EditIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>
					<Typography fontSize={14}>Edit Lead</Typography>
				</MenuItem>
				<MenuItem
					onClick={() => {
						setPreviewLead(activeMenuRow?.leadId ?? null);
						setRowMenuAnchor(null);
						setActiveMenuRow(null);
					}}
				>
					<VisibilityIcon
						fontSize="small"
						sx={{ mr: 1.5, color: "text.secondary" }}
					/>
					<Typography fontSize={14}>View</Typography>
				</MenuItem>
				{access.isAdmin && (
					<MenuItem
						onClick={() => {
							const assignedCallerId =
								activeMenuRow?.assignedCaller?._id;
							setSelectedCallerIds(
								assignedCallerId ? [assignedCallerId] : []
							);
							setCallerSearchTerm("");
							setAssignCallerDialogOpen(true);
							fetchDialogCallers();
							setRowMenuAnchor(null);
						}}
					>
						<PersonAddAlt1Icon
							fontSize="small"
							sx={{ mr: 1.5, color: "text.secondary" }}
						/>
						<Typography fontSize={14}>Assign Caller</Typography>
					</MenuItem>
				)}
				{access.isAdmin && (
					<MenuItem
						onClick={() => {
							setDeleteDialogOpen(true);
							setRowMenuAnchor(null);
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
				)}
			</Menu>

			<EditLeadDialog
				open={editLeadOpen}
				mode={editLeadMode}
				onClose={() => {
					setEditLeadOpen(false);
					setActiveMenuRow(null);
				}}
				availableCallers={dialogCallers}
				leadId={activeMenuRow?.leadId}
				campaignId={id}
				onSuccess={() => {
					setLeadCache({});
					setLeadsRefreshKey(prev => prev + 1);
					setPaginationModel(prev => ({ ...prev, page: 0 }));
				}}
			/>

			{access.isAdmin && (
				<Dialog
					open={deleteDialogOpen}
					onClose={() => {
						if (deleteLoading) return;
						setDeleteDialogOpen(false);
						setActiveMenuRow(null);
					}}
					maxWidth="xs"
					fullWidth
				>
					<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
						Delete Lead
					</DialogTitle>
					<DialogContent>
						<Typography variant="body2" color="text.secondary">
							Are you sure you want to delete{" "}
							<Typography
								component="span"
								variant="body2"
								fontWeight={600}
								color="text.primary"
							>
								{activeMenuRow
									? getLeadName(activeMenuRow) || "this lead"
									: "this lead"}
							</Typography>
							? This action cannot be undone.
						</Typography>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
						<Button
							onClick={() => {
								setDeleteDialogOpen(false);
								setActiveMenuRow(null);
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
							onClick={handleDeleteLead}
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
			)}

			{access.isAdmin && (
				<Dialog
					open={bulkDeleteDialogOpen}
					onClose={() => {
						if (actionLoading) return;
						setBulkDeleteDialogOpen(false);
					}}
					maxWidth="xs"
					fullWidth
				>
					<DialogTitle sx={{ fontWeight: 600, fontSize: 18, pb: 1 }}>
						Delete Selected Leads
					</DialogTitle>
					<DialogContent>
						<Typography variant="body2" color="text.secondary">
							Are you sure you want to delete{" "}
							<Typography
								component="span"
								variant="body2"
								fontWeight={600}
								color="text.primary"
							>
								{selectedLeadCount} lead
								{selectedLeadCount > 1 ? "s" : ""}
							</Typography>
							? This action cannot be undone.
						</Typography>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2.5, pt: 0 }}>
						<Button
							onClick={() => setBulkDeleteDialogOpen(false)}
							disabled={actionLoading}
						>
							Cancel
						</Button>
						<Button
							variant="contained"
							color="error"
							disableElevation
							disabled={actionLoading}
							onClick={handleDeleteSelectedLeads}
							sx={{
								"&.Mui-disabled": {
									backgroundColor: "error.main",
									color: "white",
								},
							}}
						>
							{actionLoading
								? "Deleting..."
								: `Delete ${selectedLeadCount} Lead${selectedLeadCount > 1 ? "s" : ""}`}
						</Button>
					</DialogActions>
				</Dialog>
			)}

			<LeadPreviewDialog
				open={Boolean(previewLead)}
				onClose={() => setPreviewLead(null)}
				leadId={previewLead}
				campaignId={id}
				showHistory={access.isAdmin}
			/>
		</Stack>
	);
}

export default CampaignLeads;
