import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
	Box,
	Button,
	Chip,
	Stack,
	Tooltip,
	Typography,
	Card,
	CardContent,
	Avatar,
	IconButton,
	Autocomplete,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	TextField,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import BarChartIcon from "@mui/icons-material/BarChart";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";

import apiClient from "../config/axios";
import type { Campaign } from "../types";
import FullScreenLoader from "../component/FullScreenLoader";
import { useNotification } from "../contexts/NotificationContext";
import LeadUploadModal from "../component/Modals/LeadUploadModal";
import { getLeadsByCampaign } from "../utils/db";
import { useAuth } from "../contexts/AuthContext";
import { removeClearingFlag, isClearingPending } from "../utils/uploadCleanup";
import HistoryIcon from "@mui/icons-material/History";
import { getAccess } from "../layout/accessRules";
import { getErrorMessage } from "../component/common/index";

function CampaignDetailsPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { showNotification } = useNotification();
	const { user } = useAuth();
	const userId = user?._id ?? "";
	const access = getAccess(user!);

	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

	const [campaign, setCampaign] = useState<Campaign | null>(null);
	const [campaignLoading, setCampaignLoading] = useState(true);
	const [totalLeads, setTotalLeads] = useState(0);
	const [uploadModalOpen, setUploadModalOpen] = useState(false);
	const [hasPendingUpload, setHasPendingUpload] = useState<boolean | null>(
		null
	);
	const [editCallersOpen, setEditCallersOpen] = useState(false);
	const [allCallers, setAllCallers] = useState<
		{ _id: string; firstName?: string; lastName?: string; email?: string }[]
	>([]);
	const [selectedCallerIds, setSelectedCallerIds] = useState<string[]>([]);
	const [callerSearchTerm, setCallerSearchTerm] = useState("");
	const [loadingCallers, setLoadingCallers] = useState(false);
	const [savingCallers, setSavingCallers] = useState(false);
	const [showAllCallers, setShowAllCallers] = useState(false);
	const assignedCallerIdsRef = useRef<string[]>([]);

	useEffect(() => {
		if (!id || !userId) return;
		if (!isClearingPending(userId, id)) return;

		const worker = new Worker(
			new URL("../workers/clearWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage({ userId, campaignId: id });

		worker.onmessage = e => {
			if (e.data.type === "DONE") {
				removeClearingFlag(userId, id);
			}
			worker.terminate();
		};
	}, [id, userId]);

	useEffect(() => {
		if (!id) return;
		const fetchCampaign = async () => {
			setCampaignLoading(true);
			try {
				const res = await apiClient.get(`/api/campaigns/${id}`);
				setCampaign(res.data.data);

				if (access.isAdmin) {
					setTotalLeads(res.data.data?.leadCount ?? 0);
				} else {
					const leadsRes = await apiClient.get(
						`/api/lead/campaign/${id}`,
						{
							params: { page: 1, limit: 1 },
						}
					);
					setTotalLeads(leadsRes.data.pagination?.total ?? 0);
				}
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setCampaignLoading(false);
			}
		};
		fetchCampaign();
	}, [id]);

	useEffect(() => {
		if (!id) return;
		const checkPending = async () => {
			if (isClearingPending(userId, id)) {
				setHasPendingUpload(false);
				return;
			}
			const records = await getLeadsByCampaign(userId, id);
			const hasPending = records.some(
				r => r.type === "valid" && r.status === "pending"
			);
			if (hasPending) {
				setHasPendingUpload(true);
				return;
			}
			setHasPendingUpload(false);
		};
		checkPending();
	}, [id]);

	useEffect(() => {
		if (!editCallersOpen) return;

		const fetchCallers = async () => {
			setLoadingCallers(true);
			try {
				const res = await apiClient.get("/api/users/get-users", {
					params: { page: 1, limit: 50, search: callerSearchTerm },
				});

				const activeCallers = (res.data.data ?? []).filter(
					(u: { role: number; status: number }) =>
						u.role === 2 && u.status === 1
				);

				setAllCallers(prev => {
					const selectedCallers = prev.filter(c =>
						assignedCallerIdsRef.current.includes(c._id)
					);
					return [...selectedCallers, ...activeCallers].filter(
						(c, i, arr) => arr.findIndex(x => x._id === c._id) === i
					);
				});
			} catch {
				showNotification("Failed to load callers", "error");
			} finally {
				setLoadingCallers(false);
			}
		};

		const t = setTimeout(fetchCallers, 300);
		return () => clearTimeout(t);
	}, [editCallersOpen, callerSearchTerm]);

	const handleUploadSuccess = async () => {
		setUploadModalOpen(false);
		try {
			const res = await apiClient.get(`/api/campaigns/${id}`);
			setCampaign(res.data.data);
			setTotalLeads(res.data.data?.leadCount ?? 0);
		} catch {
			showNotification("Failed to get leadCount", "error");
		}
		if (isClearingPending(userId, id!)) {
			setHasPendingUpload(false);
			return;
		}
		try {
			const records = await getLeadsByCampaign(userId, id!);
			const hasPending = records.some(
				r => r.type === "valid" && r.status === "pending"
			);
			if (hasPending) {
				setHasPendingUpload(true);
				return;
			}
			setHasPendingUpload(false);
		} catch {
			setHasPendingUpload(false);
		}
	};

	const handleSaveCallers = async () => {
		setSavingCallers(true);
		try {
			await apiClient.patch(`/api/campaigns/${id}/callers`, {
				assignedToCaller: selectedCallerIds,
			});
			showNotification("Callers updated successfully", "success");
			const res = await apiClient.get(`/api/campaigns/${id}`);
			setCampaign(res.data.data);
			assignedCallerIdsRef.current = [];
			setEditCallersOpen(false);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setSavingCallers(false);
		}
	};

	const handleOpenEditCallers = async () => {
		setEditCallersOpen(true);
		setLoadingCallers(true);
		try {
			const res = await apiClient.get(`/api/campaigns/${id}/callers`, {
				params: { all: "true" },
			});
			const fetchedCallers = res.data.data ?? [];
			const ids = fetchedCallers.map((c: { _id: string }) => c._id);

			setAllCallers(fetchedCallers);
			setSelectedCallerIds(ids);
			assignedCallerIdsRef.current = ids;
		} catch {
			showNotification("Failed to load callers", "error");
		} finally {
			setLoadingCallers(false);
		}
	};

	if (campaignLoading) return <FullScreenLoader />;

	if (!campaign) {
		return (
			<Stack
				height="80vh"
				alignItems="center"
				justifyContent="center"
				spacing={2}
			>
				<Typography variant="h5" fontWeight={600}>
					Record not found
				</Typography>
				<Button
					variant="contained"
					onClick={() => navigate("/campaigns")}
				>
					Back to Campaigns
				</Button>
			</Stack>
		);
	}

	const isInactive = campaign.campaignStatus === "Inactive";
	const callerCount = Array.isArray(campaign.assignedToCaller)
		? campaign.assignedToCaller.length
		: 0;

	const uploadLoading = hasPendingUpload === null;
	const uploadLabel = uploadLoading
		? "Loading..."
		: hasPendingUpload
			? "Continue Upload"
			: "Add Leads";
	const uploadColor: "primary" | "warning" = hasPendingUpload
		? "warning"
		: "primary";

	return (
		<Box width="100%" pb={4}>
			<Card variant="outlined" sx={{ mb: 2, borderColor: "divider" }}>
				<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
					<Stack
						direction="row"
						alignItems="center"
						gap={1}
						flexWrap="wrap"
						mb={0.75}
					>
						<Chip
							label={campaign.campaignType}
							size="small"
							sx={{
								bgcolor: "primary.light",
								color: "primary.main",
								fontWeight: 600,
								borderRadius: "100px",
								height: 24,
								fontSize: 11,
							}}
						/>
						<Chip
							label={isInactive ? "Inactive" : "● Active"}
							size="small"
							sx={{
								bgcolor: isInactive
									? "divider"
									: "success.light",
								color: isInactive
									? "text.secondary"
									: "success.main",
								fontWeight: 600,
								borderRadius: "100px",
								height: 24,
								fontSize: 11,
							}}
						/>
					</Stack>

					<Typography
						variant="h6"
						fontWeight={600}
						noWrap
						sx={{
							mb: 0.5,
							whiteSpace: "pre-wrap",
							wordBreak: "break-word",
						}}
					>
						{campaign.campaignName}
					</Typography>

					<Typography
						variant="body2"
						color="text.secondary"
						sx={{
							whiteSpace: "pre-wrap",
							wordBreak: "break-word",
						}}
					>
						{campaign.campaignDescription ||
							"No description provided."}
					</Typography>
				</CardContent>
			</Card>

			{access.isAdmin && (
				<Card variant="outlined" sx={{ mb: 2, borderColor: "divider" }}>
					<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
						<Stack
							direction="row"
							alignItems="center"
							justifyContent="space-between"
							mb={1.5}
						>
							<Typography variant="subtitle2" fontWeight={500}>
								Assigned Callers
							</Typography>
							<Stack
								direction="row"
								alignItems="center"
								spacing={1}
							>
								<Typography
									variant="body2"
									color="text.secondary"
								>
									{callerCount} caller
								</Typography>
								<IconButton
									size="small"
									onClick={handleOpenEditCallers}
								>
									<EditIcon fontSize="small" />
								</IconButton>
							</Stack>
						</Stack>

						{callerCount === 0 ? (
							<Typography variant="body2" color="text.secondary">
								No callers assigned
							</Typography>
						) : (
							<>
								<Stack direction="row" flexWrap="wrap" gap={1}>
									{(showAllCallers
										? (campaign.assignedToCaller ?? [])
										: (
												campaign.assignedToCaller ?? []
											).slice(0, 10)
									).map((caller, index) =>
										typeof caller !== "string" ? (
											<Chip
												key={caller._id ?? index}
												icon={<PersonOutlineIcon />}
												label={`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim()}
												size="small"
												variant="outlined"
												sx={{ borderRadius: 99 }}
											/>
										) : null
									)}
								</Stack>
								{callerCount > 10 && (
									<Button
										size="small"
										variant="text"
										onClick={() =>
											setShowAllCallers(prev => !prev)
										}
										sx={{ mt: 1, p: 0, fontSize: 12 }}
									>
										{showAllCallers
											? "Hide"
											: `+${callerCount - 10} more`}
									</Button>
								)}
							</>
						)}
					</CardContent>
				</Card>
			)}

			<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
				<Card
					variant="outlined"
					sx={{ flex: 1, borderColor: "divider" }}
				>
					<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
						<Stack
							direction="row"
							alignItems="center"
							spacing={2}
							mb={2}
						>
							<Avatar
								sx={{
									bgcolor: "#EEF2FF",
									width: 40,
									height: 40,
									flexShrink: 0,
								}}
							>
								<Box sx={{ color: "#4F46E5", display: "flex" }}>
									<BarChartIcon fontSize="small" />
								</Box>
							</Avatar>
							<Box>
								<Typography
									variant="h5"
									fontWeight={700}
									lineHeight={1.2}
								>
									{totalLeads}
								</Typography>
								<Typography
									variant="body2"
									color="text.secondary"
								>
									{access.isAdmin
										? "Total Leads"
										: "Assigned Leads"}
								</Typography>
							</Box>
						</Stack>

						{/* Buttons row — wraps on mobile */}
						<Stack direction="row" flexWrap="wrap" gap={1}>
							{access.isAdmin && !isInactive && (
								<Tooltip
									title={
										isInactive ? "Campaign is inactive" : ""
									}
								>
									<span>
										<Button
											variant={
												hasPendingUpload
													? "contained"
													: "outlined"
											}
											color={uploadColor}
											startIcon={
												<CloudUploadIcon fontSize="small" />
											}
											onClick={() =>
												setUploadModalOpen(true)
											}
											disabled={uploadLoading}
											disableElevation
											size="small"
											sx={{
												borderRadius: 2,
												fontWeight: 600,
												whiteSpace: "nowrap",
											}}
										>
											{uploadLabel}
										</Button>
									</span>
								</Tooltip>
							)}
							<Button
								variant="contained"
								disableElevation
								size="small"
								onClick={() =>
									navigate(`/campaign/${id}/leads`)
								}
								sx={{
									borderRadius: 2,
									fontWeight: 600,
									whiteSpace: "nowrap",
								}}
							>
								View Leads
							</Button>
							{access.isAdmin && (
								<Button
									variant="outlined"
									disableElevation
									size="small"
									startIcon={<HistoryIcon fontSize="small" />}
									onClick={() =>
										navigate(`/campaign/${id}/activity`)
									}
									sx={{
										borderRadius: 2,
										fontWeight: 600,
										whiteSpace: "nowrap",
									}}
								>
									{isMobile ? "Activity" : "Activity"}
								</Button>
							)}
						</Stack>
					</CardContent>
				</Card>

				{access.isAdmin && (
					<Card
						variant="outlined"
						sx={{ flex: 1, borderColor: "divider" }}
					>
						<CardContent
							sx={{
								display: "flex",
								alignItems: "center",
								gap: 2,
								p: 2.5,
								"&:last-child": { pb: 2.5 },
							}}
						>
							<Avatar
								sx={{
									bgcolor: "#FFF7ED",
									width: 40,
									height: 40,
									flexShrink: 0,
								}}
							>
								<Box sx={{ color: "#EA580C", display: "flex" }}>
									<ArrowDownwardIcon fontSize="small" />
								</Box>
							</Avatar>

							<Box sx={{ flex: 1, minWidth: 0 }}>
								<Typography
									variant="subtitle1"
									fontWeight={700}
								>
									Reports
								</Typography>
								<Typography
									variant="body2"
									color="text.secondary"
								>
									Download calling reports
								</Typography>
							</Box>

							<Button
								variant="outlined"
								onClick={() =>
									navigate(`/reports?campaignId=${id}`)
								}
								sx={{
									borderRadius: 2,
									whiteSpace: "nowrap",
									flexShrink: 0,
								}}
							>
								View Reports
							</Button>
						</CardContent>
					</Card>
				)}
			</Stack>

			{access.isAdmin && (
				<LeadUploadModal
					open={uploadModalOpen}
					onClose={() => setUploadModalOpen(false)}
					campaignId={id || ""}
					onSuccess={handleUploadSuccess}
				/>
			)}

			{access.isAdmin && (
				<Dialog
					open={editCallersOpen}
					onClose={() => setEditCallersOpen(false)}
					fullWidth
					maxWidth="sm"
				>
					<DialogTitle>Edit Assigned Callers</DialogTitle>
					<DialogContent>
						<Autocomplete
							multiple
							options={allCallers}
							loading={loadingCallers}
							disableCloseOnSelect
							filterSelectedOptions
							inputValue={callerSearchTerm}
							noOptionsText="No callers found"
							onClose={() => setCallerSearchTerm("")}
							value={allCallers.filter(c =>
								selectedCallerIds.includes(c._id)
							)}
							onInputChange={(_, value, reason) => {
								if (reason === "input" || reason === "clear")
									setCallerSearchTerm(value);
							}}
							onChange={(_, selected) =>
								setSelectedCallerIds(selected.map(c => c._id))
							}
							getOptionLabel={option =>
								`${option.firstName ?? ""} ${option.lastName ?? ""}`.trim() ||
								option.email ||
								option._id
							}
							isOptionEqualToValue={(option, value) =>
								option._id === value._id
							}
							filterOptions={options => options}
							sx={{ mt: 1 }}
							renderOption={(props, option) => {
								return (
									<li {...props} key={option._id}>
										<Tooltip
											title={
												option.email ||
												"Email not available"
											}
											placement="right"
										>
											<span>
												{`${option.firstName ?? ""} ${option.lastName ?? ""}`.trim() ||
													option.email ||
													option._id}
											</span>
										</Tooltip>
									</li>
								);
							}}
							renderTags={(value, getTagProps) =>
								value.map((option, index) => {
									const { key, ...tagProps } = getTagProps({
										index,
									});
									return (
										<Tooltip
											key={key}
											title={option.email}
											placement="top"
										>
											<span>
												<Chip
													{...tagProps}
													label={
														`${option.firstName ?? ""} ${option.lastName ?? ""}`.trim() ||
														option.email ||
														option._id
													}
													size="small"
												/>
											</span>
										</Tooltip>
									);
								})
							}
							renderInput={params => (
								<TextField
									{...params}
									label="Assigned Callers"
									placeholder="Search by name or email"
									helperText={
										loadingCallers
											? "Loading callers..."
											: "Search and select active callers"
									}
								/>
							)}
						/>
					</DialogContent>
					<DialogActions>
						<Button onClick={() => setEditCallersOpen(false)}>
							Cancel
						</Button>
						<Button
							variant="contained"
							disableElevation
							disabled={savingCallers}
							onClick={handleSaveCallers}
						>
							{savingCallers ? "Saving..." : "Update"}
						</Button>
					</DialogActions>
				</Dialog>
			)}
		</Box>
	);
}

export default CampaignDetailsPage;
