import { useEffect, useState } from "react";
import {
	Avatar,
	Box,
	Button,
	CircularProgress,
	Dialog,
	DialogContent,
	DialogTitle,
	IconButton,
	InputAdornment,
	Stack,
	TextField,
	Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import SearchIcon from "@mui/icons-material/Search";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";
import { getErrorMessage } from "../common/index";
import type { Lead, Campaign } from "../../types/index";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import CallIcon from "@mui/icons-material/Call";

type Props = {
	open: boolean;
	onClose: () => void;
	leads: Lead[];
	onSuccess: () => void;
};

const LIMIT = 10;

const MoveToCampaignModal = ({ open, onClose, leads, onSuccess }: Props) => {
	const { showNotification } = useNotification();

	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [campaigns, setCampaigns] = useState<Campaign[]>([]);
	const [page, setPage] = useState(1);
	const [hasMore, setHasMore] = useState(true);
	const [loading, setLoading] = useState(false);
	const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
		null
	);
	const [isMoving, setIsMoving] = useState(false);

	useEffect(() => {
		const t = setTimeout(() => {
			setDebouncedSearch(searchTerm.trim());
			setPage(1);
		}, 400);
		return () => clearTimeout(t);
	}, [searchTerm]);

	useEffect(() => {
		if (!open) {
			setSearchTerm("");
			setDebouncedSearch("");
			setCampaigns([]);
			setPage(1);
			setHasMore(true);
			setSelectedCampaign(null);
		}
	}, [open]);

	useEffect(() => {
		if (!open) return;

		const fetchCampaigns = async () => {
			setLoading(true);
			try {
				const res = await apiClient.get(
					"/api/campaigns/get-campaigns",
					{
						params: {
							page,
							limit: LIMIT,
							search: debouncedSearch,
							status: "Active",
						},
					}
				);

				const newData: Campaign[] = res.data.data ?? [];
				const pagination = res.data.pagination;

				setCampaigns(prev =>
					page === 1 ? newData : [...prev, ...newData]
				);
				setHasMore(pagination.page < pagination.pages);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLoading(false);
			}
		};

		fetchCampaigns();
	}, [open, page, debouncedSearch]);

	const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
		const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
		if (
			scrollTop + clientHeight >= scrollHeight - 50 &&
			hasMore &&
			!loading
		) {
			setPage(prev => prev + 1);
		}
	};

	const handleConfirmMove = async () => {
		if (!selectedCampaign) return;
		setIsMoving(true);
		try {
			const res = await apiClient.post("/api/lead/move-to-campaign", {
				campaignId: selectedCampaign._id,
				leadIds: leads.map(l => l._id),
			});
			showNotification(res.data.message, "success");
			onSuccess();
			onClose();
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setIsMoving(false);
		}
	};

	const leadName =
		leads.length === 1
			? [leads[0].firstName, leads[0].lastName]
					.filter(Boolean)
					.join(" ") || "this lead"
			: `${leads.length} leads`;

	return (
		<Dialog
			open={open}
			onClose={onClose}
			maxWidth="xs"
			fullWidth
			PaperProps={{
				sx: {
					height: "70vh",
					display: "flex",
					flexDirection: "column",
					overflow: "hidden",
				},
			}}
		>
			<DialogTitle sx={{ pr: 6, pb: 1, flexShrink: 0 }}>
				<Typography variant="h6" fontWeight={700}>
					Move to Campaign
				</Typography>
				<Typography variant="body2" color="text.secondary" mt={0.5}>
					{leadName}
				</Typography>
				<IconButton
					size="small"
					onClick={onClose}
					sx={{ position: "absolute", right: 12, top: 12 }}
				>
					<CloseIcon fontSize="small" />
				</IconButton>
			</DialogTitle>

			<Box
				sx={{
					px: 2,
					py: 1,
					borderBottom: "1px solid",
					borderColor: "divider",
					flexShrink: 0,
				}}
			>
				<TextField
					fullWidth
					size="small"
					placeholder="Search campaigns"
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
			</Box>

			<DialogContent
				sx={{ px: 2, py: 1, overflowY: "auto", flex: 1 }}
				onScroll={handleScroll}
			>
				{loading && page === 1 ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						sx={{ height: "100%" }}
					>
						<CircularProgress size={32} />
					</Stack>
				) : !loading && campaigns.length === 0 ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						spacing={1.5}
						sx={{ height: "100%" }}
					>
						<Avatar sx={{ bgcolor: "action.hover" }}>
							<CampaignOutlinedIcon color="disabled" />
						</Avatar>
						<Typography
							variant="body2"
							fontWeight={600}
							color="text.secondary"
						>
							No campaigns found
						</Typography>
					</Stack>
				) : (
					<Stack spacing={1} py={1}>
						{campaigns.map(c => {
							const isSelected = selectedCampaign?._id === c._id;
							return (
								<Box
									key={c._id}
									onClick={() =>
										setSelectedCampaign(
											isSelected ? null : c
										)
									}
									sx={{
										display: "flex",
										alignItems: "flex-start",
										gap: 1.5,
										border: "1.5px solid",
										borderColor: isSelected
											? "primary.main"
											: "divider",
										borderRadius: 1,
										px: 1.5,
										py: 1.25,
										cursor: "pointer",
										bgcolor: isSelected
											? "primary.50"
											: "transparent",
										transition:
											"border-color 0.15s, background 0.15s",
										"&:hover": {
											borderColor: "primary.main",
											bgcolor: isSelected
												? "primary.50"
												: "action.hover",
										},
									}}
								>
									{isSelected ? (
										<CheckCircleIcon
											color="primary"
											sx={{ fontSize: 20, flexShrink: 0 }}
										/>
									) : (
										<RadioButtonUncheckedIcon
											sx={{
												fontSize: 20,
												flexShrink: 0,
												color: "text.disabled",
											}}
										/>
									)}

									<Box sx={{ flex: 1, minWidth: 0 }}>
										<Typography
											variant="body2"
											fontWeight={isSelected ? 700 : 600}
											color={
												isSelected
													? "primary.main"
													: "text.primary"
											}
											sx={{
												wordBreak: "break-word",
												lineHeight: 1.4,
											}}
										>
											{c.campaignName}
										</Typography>

										<Typography
											variant="caption"
											color="text.secondary"
											sx={{
												display: "block",
												mt: 0.3,
												lineHeight: 1.6,
											}}
										>
											{c.campaignType}
											{"  ·  "}
											<PeopleAltOutlinedIcon
												sx={{
													fontSize: 13,
													verticalAlign: "middle",
												}}
											/>
											{` ${c.leadCount ?? 0} leads`}
											{"  ·  "}
											<CallIcon
												sx={{
													fontSize: 13,
													verticalAlign: "middle",
												}}
											/>
											{` ${c.callerCount ?? 0} callers`}
										</Typography>
									</Box>

									<Box
										sx={{
											px: 1,
											py: 0.3,
											borderRadius: 2,
											fontSize: 11,
											fontWeight: 600,
											bgcolor:
												c.campaignStatus === "Active"
													? "success.light"
													: "grey.300",
											color:
												c.campaignStatus === "Active"
													? "success.dark"
													: "text.secondary",
											whiteSpace: "nowrap",
											flexShrink: 0,
										}}
									>
										{c.campaignStatus}
									</Box>
								</Box>
							);
						})}

						{loading && (
							<Stack alignItems="center" py={1}>
								<CircularProgress size={20} />
							</Stack>
						)}
					</Stack>
				)}
			</DialogContent>
			<Box
				sx={{
					px: 2,
					py: 1.5,
					borderTop: "1px solid",
					borderColor: "divider",
					flexShrink: 0,
				}}
			>
				{selectedCampaign && (
					<Typography
						variant="caption"
						color="text.secondary"
						display="block"
						mb={1}
						noWrap
					>
						Selected:{" "}
						<Typography
							component="span"
							variant="caption"
							fontWeight={700}
							color="primary.main"
						>
							{selectedCampaign.campaignName}
						</Typography>
					</Typography>
				)}
				<Button
					fullWidth
					variant="contained"
					disableElevation
					disabled={!selectedCampaign || isMoving}
					onClick={handleConfirmMove}
					startIcon={
						isMoving ? (
							<CircularProgress size={14} color="inherit" />
						) : undefined
					}
					sx={{ borderRadius: 1, fontWeight: 600 }}
				>
					{isMoving ? "Moving..." : "Confirm Move"}
				</Button>
			</Box>
		</Dialog>
	);
};

export default MoveToCampaignModal;
