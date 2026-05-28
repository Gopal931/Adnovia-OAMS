import { useEffect, useRef, useState } from "react";
import {
	Avatar,
	Box,
	CircularProgress,
	Dialog,
	DialogContent,
	DialogTitle,
	IconButton,
	InputAdornment,
	Stack,
	TextField,
	Tooltip,
	Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PersonIcon from "@mui/icons-material/Person";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LocalPhoneOutlinedIcon from "@mui/icons-material/LocalPhoneOutlined";
import SearchIcon from "@mui/icons-material/Search";
import { isAxiosError } from "axios";

import apiClient from "../../config/axios";
import { useNotification } from "../../contexts/NotificationContext";
import type { Campaign, CampaignAssignedCaller } from "../../types";
import { fallbackImage } from "../../utils";
import type { memberRef } from "../../types/index";
type Props = {
	open: boolean;
	onClose: () => void;
	campaign?: Campaign | null;
	members?: memberRef[];
};

const LIMIT = 10;

const getCallerName = (caller: CampaignAssignedCaller) =>
	[caller.firstName, caller.lastName].filter(Boolean).join(" ") ||
	caller.email;

const getMobile = (caller: CampaignAssignedCaller) => {
	if (!caller.mobile) return null;
	const code = caller.countryCode
		? `+${caller.countryCode.replace(/^\+/, "")} `
		: "";
	return `${code}${caller.mobile}`;
};

const CallerModal = ({ open, onClose, campaign, members }: Props) => {
	const [callers, setCallers] = useState<CampaignAssignedCaller[]>([]);
	const [loading, setLoading] = useState(false);
	const [page, setPage] = useState(1);
	const [hasMore, setHasMore] = useState(false);
	const [searchTerm, setSearchTerm] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");

	const isMembersMode = !!members;
	const filteredMembers = isMembersMode
		? (members ?? []).filter(m => {
				if (!debouncedSearch) return true;
				const q = debouncedSearch.toLowerCase();
				return (
					m.firstName?.toLowerCase().includes(q) ||
					m.lastName?.toLowerCase().includes(q) ||
					m.email?.toLowerCase().includes(q) ||
					m.mobile?.includes(q)
				);
			})
		: [];

	const { showNotification } = useNotification();
	const scrollRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const id = window.setTimeout(() => {
			setDebouncedSearch(searchTerm.trim());
			setPage(1);
			setCallers([]);
		}, 300);
		return () => window.clearTimeout(id);
	}, [searchTerm]);

	useEffect(() => {
		if (!open) {
			setCallers([]);
			setPage(1);
			setHasMore(false);
			setSearchTerm("");
			setDebouncedSearch("");
		}
	}, [open]);

	useEffect(() => {
		if (!open || !campaign?._id || isMembersMode) return;

		const fetchCampaignCallers = async () => {
			setLoading(true);
			try {
				const res = await apiClient.get(
					`/api/campaigns/${campaign._id}/callers`,
					{ params: { page, limit: LIMIT, search: debouncedSearch } }
				);

				const newCallers: CampaignAssignedCaller[] =
					res.data.data ?? [];
				const pagination = res.data.pagination;

				setCallers(prev =>
					page === 1 ? newCallers : [...prev, ...newCallers]
				);
				setHasMore(pagination.page < pagination.pages);
			} catch (error) {
				const message = isAxiosError(error)
					? error.response?.data?.message ||
						error.response?.data?.error ||
						error.message
					: "Failed to load assigned callers";
				showNotification(message, "error");
			} finally {
				setLoading(false);
			}
		};

		fetchCampaignCallers();
	}, [
		open,
		campaign?._id,
		page,
		debouncedSearch,
		showNotification,
		isMembersMode,
	]);

	const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
		const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
		const nearBottom = scrollTop + clientHeight >= scrollHeight - 50;
		if (nearBottom && hasMore && !loading) {
			setPage(prev => prev + 1);
		}
	};

	const displayList = isMembersMode ? filteredMembers : callers;

	return (
		<Dialog
			open={open}
			onClose={onClose}
			maxWidth="xs"
			fullWidth
			PaperProps={{
				sx: {
					maxHeight: "500px",
					display: "flex",
					flexDirection: "column",
				},
			}}
		>
			<DialogTitle sx={{ pr: 6, pb: 1, flexShrink: 0 }}>
				<Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
					<Box>
						<Typography
							variant="h6"
							fontWeight={700}
							lineHeight={1.2}
							mb={1}
						>
							{isMembersMode
								? "Team Members"
								: "Assigned Callers"}
							{displayList.length > 0 && (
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
										verticalAlign: "middle",
									}}
								>
									{isMembersMode
										? (members?.length ?? 0)
										: (campaign?.callerCount ??
											callers.length)}
								</Box>
							)}
						</Typography>
						{!isMembersMode && (
							<Tooltip
								title={campaign?.campaignName ?? ""}
								placement="bottom-start"
							>
								<Typography
									variant="body2"
									color="text.secondary"
									sx={{
										cursor: "default",
										display: "-webkit-box",
										WebkitLineClamp: 2,
										WebkitBoxOrient: "vertical",
										overflow: "hidden",
									}}
								>
									{campaign?.campaignName}
								</Typography>
							</Tooltip>
						)}
					</Box>
				</Box>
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
					flexShrink: 0,
					borderBottom: "1px solid",
					borderColor: "divider",
				}}
			>
				<TextField
					fullWidth
					size="small"
					placeholder="Search by name, email or mobile"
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
				ref={scrollRef}
				onScroll={handleScroll}
				sx={{ pt: 1, pb: 1, px: 2, overflowY: "auto", flex: 1 }}
			>
				{loading && page === 1 && callers.length === 0 ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						sx={{ height: "100%" }}
					>
						<CircularProgress size={32} />
					</Stack>
				) : !loading && displayList.length === 0 ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						spacing={1.5}
						sx={{ height: "100%" }}
					>
						<Avatar sx={{ bgcolor: "action.hover" }}>
							<PersonIcon color="disabled" />
						</Avatar>
						<Typography
							variant="body2"
							fontWeight={600}
							color="text.secondary"
						>
							{debouncedSearch
								? "No results found"
								: isMembersMode
									? "No members assigned"
									: "No callers assigned"}
						</Typography>
					</Stack>
				) : (
					<Stack spacing={1} pb={1}>
						{displayList.map(caller => {
							const mobile = getMobile(
								caller as CampaignAssignedCaller
							);
							return (
								<Box
									key={caller._id}
									sx={{
										display: "flex",
										alignItems: "flex-start",
										gap: 2.1,
										border: "1px solid",
										borderColor: "divider",
										borderRadius: 1,
										px: 1.5,
										py: 1.25,
										bgcolor: "background.paper",
									}}
								>
									<Avatar
										src={fallbackImage({
											firstName: caller.firstName ?? "",
											lastName:
												caller.lastName ??
												caller.firstName?.[1] ??
												caller.firstName?.[0] ??
												"",
										})}
										sx={{
											width: 40,
											height: 40,
											flexShrink: 0,
										}}
									/>
									<Box sx={{ minWidth: 0 }}>
										<Tooltip
											title={getCallerName(
												caller as CampaignAssignedCaller
											)}
											placement="top"
										>
											<Typography
												variant="body2"
												fontWeight={700}
												mb={0.25}
												sx={{
													display: "-webkit-box",
													WebkitLineClamp: 1,
													WebkitBoxOrient: "vertical",
													overflow: "hidden",
													wordBreak: "break-word",
												}}
											>
												{getCallerName(
													caller as CampaignAssignedCaller
												)}
											</Typography>
										</Tooltip>
										<Box
											sx={{
												display: "flex",
												alignItems: "center",
												gap: 0.5,
											}}
										>
											<EmailOutlinedIcon
												sx={{
													fontSize: 13,
													color: "text.secondary",
													flexShrink: 0,
												}}
											/>
											<Typography
												variant="caption"
												color="text.secondary"
												sx={{
													display: "-webkit-box",
													WebkitLineClamp: 2,
													WebkitBoxOrient: "vertical",
													overflow: "hidden",
													wordBreak: "break-word",
												}}
											>
												{caller.email}
											</Typography>
										</Box>
										{mobile && (
											<Box
												sx={{
													display: "flex",
													alignItems: "center",
													gap: 0.5,
													mt: 0.25,
												}}
											>
												<LocalPhoneOutlinedIcon
													sx={{
														fontSize: 13,
														color: "text.secondary",
														flexShrink: 0,
													}}
												/>
												<Typography
													variant="caption"
													color="text.secondary"
													noWrap
												>
													{mobile}
												</Typography>
											</Box>
										)}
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
		</Dialog>
	);
};

export default CallerModal;
