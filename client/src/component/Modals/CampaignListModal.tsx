import { useEffect, useState } from "react";
import {
	Avatar,
	Box,
	Dialog,
	DialogContent,
	DialogTitle,
	IconButton,
	InputAdornment,
	Stack,
	TextField,
	Tooltip,
	Typography,
	CircularProgress,
	Divider,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import SearchIcon from "@mui/icons-material/Search";
import apiClient from "../../config/axios";
import type { LeadCampaign } from "../../types/index";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import { formatDateTime } from "../common/index";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import InputIcon from "@mui/icons-material/Input";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import { useNavigate } from "react-router-dom";

type Props = {
	open: boolean;
	onClose: () => void;
	leadId: string;
};

const CampaignListModal = ({ open, onClose, leadId }: Props) => {
	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [campaigns, setCampaigns] = useState<LeadCampaign[]>([]);
	const [page, setPage] = useState(1);
	const [hasMore, setHasMore] = useState(true);
	const [loading, setLoading] = useState(false);
	const navigate = useNavigate();

	useEffect(() => {
		const t = setTimeout(() => {
			setDebouncedSearch(searchTerm);
			setPage(1);
		}, 400);
		return () => clearTimeout(t);
	}, [searchTerm]);

	useEffect(() => {
		if (!open || !leadId) return;

		const fetchData = async () => {
			setLoading(true);
			try {
				const res = await apiClient.get(
					`/api/lead/${leadId}/campaigns`,
					{
						params: {
							page,
							limit: 5,
							search: debouncedSearch,
						},
					}
				);

				const newData = res.data.data ?? [];

				setCampaigns(prev =>
					page === 1 ? newData : [...prev, ...newData]
				);

				const pagination = res.data.pagination;
				setHasMore(pagination.page < pagination.pages);
			} catch (err) {
				console.error("Failed to fetch campaigns", err);
			} finally {
				setLoading(false);
			}
		};

		fetchData();
	}, [open, leadId, page, debouncedSearch]);

	useEffect(() => {
		if (!open) {
			setCampaigns([]);
			setPage(1);
			setSearchTerm("");
			setHasMore(true);
		}
	}, [open]);

	const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
		const target = e.currentTarget;
		if (
			target.scrollTop + target.clientHeight >=
				target.scrollHeight - 20 &&
			hasMore &&
			!loading
		) {
			setPage(prev => prev + 1);
		}
	};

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
				},
			}}
		>
			<DialogTitle sx={{ pr: 6, pb: 1 }}>
				<Typography variant="h6" fontWeight={700}>
					Campaigns
					<Box
						component="span"
						sx={{
							ml: 1,
							px: 0.8,
							py: 0.1,
							bgcolor: "primary.light",
							color: "primary.main",
							borderRadius: 2,
							fontSize: "0.85rem",
							fontWeight: 600,
						}}
					>
						{campaigns.length}
					</Box>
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
				sx={{ px: 2, py: 1, overflowY: "auto" }}
				onScroll={handleScroll}
			>
				{campaigns.length === 0 && !loading ? (
					<Stack
						alignItems="center"
						justifyContent="center"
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
					<Stack spacing={1}>
						{campaigns.map(c => (
							<Box
								key={c.campaignId}
								sx={{
									display: "flex",
									flexDirection: "column",
									gap: 1,
									border: "1px solid",
									borderColor: "divider",
									borderRadius: 1,
									px: 1.5,
									py: 1.25,
								}}
							>
								<Stack
									direction="row"
									alignItems="flex-start"
									justifyContent="space-between"
									gap={1}
								>
									<Stack
										direction="row"
										alignItems="flex-start"
										gap={1.5}
										flex={1}
										minWidth={0}
									>
										<Avatar
											sx={{
												width: 32,
												height: 32,
												bgcolor: "primary.light",
												color: "primary.main",
												flexShrink: 0,
											}}
										>
											<CampaignOutlinedIcon fontSize="small" />
										</Avatar>
										<Typography
											fontWeight={600}
											onClick={() => {
												onClose();
												navigate(
													`/campaign/${c.campaignId}/leads`,
													{
														state: {
															highlightLeadId:
																leadId,
														},
													}
												);
											}}
											sx={{
												display: "-webkit-box",
												WebkitLineClamp: 2,
												WebkitBoxOrient: "vertical",
												overflow: "hidden",
												wordBreak: "break-word",
												cursor: "pointer",
											}}
										>
											{c.campaignName}
										</Typography>
									</Stack>
									<Box
										sx={{
											px: 1,
											py: 0.3,
											borderRadius: 2,
											fontSize: 11,
											fontWeight: 600,
											flexShrink: 0,
											bgcolor:
												c.campaignStatus === "Active"
													? "success.light"
													: "grey.300",
											color:
												c.campaignStatus === "Active"
													? "success.dark"
													: "text.secondary",
										}}
									>
										{c.campaignStatus}
									</Box>
								</Stack>

								<Divider />

								<Stack
									direction="row"
									alignItems="center"
									flexWrap="wrap"
									gap={1}
								>
									<Stack
										direction="row"
										alignItems="center"
										gap={0.7}
									>
										<LayersOutlinedIcon
											sx={{
												fontSize: 13,
												color: "text.secondary",
											}}
										/>
										<Typography
											variant="caption"
											color="text.secondary"
											fontWeight={600}
										>
											Stage {c.leadStage}
										</Typography>
									</Stack>

									<Typography
										variant="caption"
										color="text.disabled"
									>
										·
									</Typography>

									<Stack
										direction="row"
										alignItems="center"
										gap={1}
									>
										<Typography
											variant="caption"
											color="text.secondary"
											fontWeight={600}
										>
											Added on campaign :{" "}
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
										>
											{formatDateTime(c.addedAt)}
										</Typography>
									</Stack>

									<Typography
										variant="caption"
										color="text.disabled"
									>
										·
									</Typography>

									<Stack
										direction="row"
										alignItems="center"
										gap={0.4}
									>
										<InputIcon
											sx={{
												fontSize: 13,
												color: "text.secondary",
											}}
										/>
										<Typography
											variant="caption"
											color="text.secondary"
										>
											{c.sourceType === "moved"
												? "Moved from All Leads"
												: c.sourceType === "reused"
													? "Linked during upload"
													: "Added via Excel upload"}
										</Typography>
									</Stack>
								</Stack>

								<Stack
									direction="row"
									alignItems="center"
									gap={0.5}
								>
									<PersonOutlineIcon
										sx={{
											fontSize: 13,
											color: "text.secondary",
										}}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
										fontWeight={600}
									>
										Assigned Caller:
									</Typography>
									{c.assignedCaller?.email ? (
										<Tooltip title={c.assignedCaller.email}>
											<Stack
												direction="row"
												alignItems="center"
												gap={0.4}
											>
												<EmailOutlinedIcon
													sx={{
														fontSize: 12,
														color: "text.secondary",
													}}
												/>
												<Typography
													variant="caption"
													color="text.secondary"
													sx={{
														maxWidth: 180,
														overflow: "hidden",
														textOverflow:
															"ellipsis",
														whiteSpace: "nowrap",
													}}
												>
													{c.assignedCaller.firstName}{" "}
													{c.assignedCaller.lastName}
												</Typography>
											</Stack>
										</Tooltip>
									) : (
										<Typography
											variant="caption"
											color="text.disabled"
										>
											N/A
										</Typography>
									)}
								</Stack>
							</Box>
						))}

						{loading && (
							<Stack
								alignItems="center"
								justifyContent="center"
								sx={{ height: "100%" }}
							>
								<CircularProgress />
							</Stack>
						)}
					</Stack>
				)}
			</DialogContent>
		</Dialog>
	);
};

export default CampaignListModal;
