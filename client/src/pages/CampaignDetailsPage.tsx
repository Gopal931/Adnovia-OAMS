import { useEffect, useState } from "react";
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
} from "@mui/material";
import {
	DataGrid,
	type GridColDef,
	type GridPaginationModel,
	type GridRenderCellParams,
} from "@mui/x-data-grid";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { isAxiosError } from "axios";

import apiClient from "../config/axios";
import type { Campaign, Lead } from "../types";
import FullScreenLoader from "../component/FullScreenLoader";
import { useNotification } from "../contexts/NotificationContext";
import LeadUploadModal from "../component/Modals/LeadUploadModal";
import { getLeadsByCampaign } from "../utils/db";

const formatDate = (value?: string) => {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return new Intl.DateTimeFormat("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
};

const leadStatusColor = (
	status: string
): "default" | "info" | "success" | "warning" | "error" | "primary" => {
	switch (status) {
		case "New":
			return "default";
		case "Contacted":
			return "info";
		case "Interested":
			return "primary";
		case "Not Interested":
			return "error";
		case "Converted":
			return "success";
		default:
			return "default";
	}
};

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

const columns: GridColDef[] = [
	{
		field: "name",
		headerName: "Student Name",
		flex: 1,
		minWidth: 160,
		valueGetter: (_: unknown, row: Lead) =>
			`${row.firstName} ${row.middleName ? row.middleName + " " : ""}${row.lastName ?? ""}`.trim(),
	},
	{ field: "city", headerName: "City", flex: 0.7, minWidth: 100 },
	{ field: "class", headerName: "Class", flex: 0.5, minWidth: 80 },
	{ field: "stream", headerName: "Stream", flex: 0.7, minWidth: 100 },
	{ field: "schoolName", headerName: "School", flex: 1.2, minWidth: 160 },
	{
		field: "studentMobile",
		headerName: "Student Mobile",
		flex: 0.9,
		minWidth: 140,
	},
	{
		field: "parentMobile",
		headerName: "Parent Mobile",
		flex: 0.9,
		minWidth: 140,
	},
	{
		field: "whatsappNumber",
		headerName: "WhatsApp",
		flex: 0.9,
		minWidth: 130,
	},
	{ field: "sourceOfLead", headerName: "Source", flex: 0.8, minWidth: 110 },
	{ field: "contactPerson", headerName: "Contact", flex: 0.7, minWidth: 100 },
	{
		field: "dateOfTest",
		headerName: "Test Date",
		flex: 0.8,
		minWidth: 120,
		valueGetter: (_: unknown, row: Lead) => formatDate(row.dateOfTest),
	},
	{
		field: "placeOfTest",
		headerName: "Test Place",
		flex: 0.8,
		minWidth: 120,
		valueGetter: (_: unknown, row: Lead) => row.placeOfTest || "-",
	},
	{
		field: "marksObtained",
		headerName: "Marks",
		flex: 0.5,
		minWidth: 80,
		valueGetter: (_: unknown, row: Lead) => row.marksObtained ?? "-",
	},
	{
		field: "interestedInEngineering",
		headerName: "Interested in Engg",
		flex: 0.8,
		minWidth: 150,
		valueGetter: (_: unknown, row: Lead) =>
			row.interestedInEngineering == null
				? "-"
				: row.interestedInEngineering
					? "Yes"
					: "No",
	},
	{
		field: "bootCampAttended",
		headerName: "Bootcamp",
		flex: 0.7,
		minWidth: 110,
		valueGetter: (_: unknown, row: Lead) =>
			row.bootCampAttended == null
				? "-"
				: row.bootCampAttended
					? "Yes"
					: "No",
	},
	{
		field: "lastCallDate",
		headerName: "Last Call",
		flex: 0.8,
		minWidth: 120,
		valueGetter: (_: unknown, row: Lead) => formatDate(row.lastCallDate),
	},
	{
		field: "leadStatus",
		headerName: "Status",
		flex: 0.8,
		minWidth: 140,
		renderCell: (params: GridRenderCellParams) => (
			<Chip
				label={params.value}
				color={leadStatusColor(params.value)}
				size="small"
			/>
		),
	},
	{ field: "stage", headerName: "Stage", flex: 0.7, minWidth: 110 },
	{
		field: "remarks",
		headerName: "Remarks",
		flex: 1,
		minWidth: 160,
		renderCell: (params: GridRenderCellParams) => {
			const text = Array.isArray(params.value)
				? params.value.join(", ")
				: "-";
			return (
				<Tooltip title={text}>
					<Box
						sx={{
							overflow: "hidden",
							textOverflow: "ellipsis",
							whiteSpace: "nowrap",
							width: "100%",
						}}
					>
						{text || "-"}
					</Box>
				</Tooltip>
			);
		},
	},
];

function CampaignDetailsPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { showNotification } = useNotification();

	const [campaign, setCampaign] = useState<Campaign | null>(null);
	const [campaignLoading, setCampaignLoading] = useState(true);
	const [leads, setLeads] = useState<Lead[]>([]);
	const [leadsLoading, setLeadsLoading] = useState(false);
	const [totalLeads, setTotalLeads] = useState(0);
	const [paginationModel, setPaginationModel] = useState<GridPaginationModel>(
		{ page: 0, pageSize: 10 }
	);
	const [uploadModalOpen, setUploadModalOpen] = useState(false);
	const [hasPendingUpload, setHasPendingUpload] = useState<boolean | null>(
		null
	);

	useEffect(() => {
		if (!id) return;

		const fetchCampaign = async () => {
			setCampaignLoading(true);
			try {
				const res = await apiClient.get(`/api/campaigns/${id}`);
				setCampaign(res.data.data);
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
			const records = await getLeadsByCampaign(id);
			const hasPending = records.some(
				r => r.type === "valid" && r.status === "pending"
			);

			if (hasPending) {
				setHasPendingUpload(true);
				return;
			}

			try {
				const res = await apiClient.get(`/api/lead/failed/${id}`);
				setHasPendingUpload(res.data.data.length > 0);
			} catch {
				setHasPendingUpload(false);
			}
		};
		checkPending();
	}, [id]);

	useEffect(() => {
		if (!id) return;

		const fetchLeads = async () => {
			setLeadsLoading(true);
			try {
				const res = await apiClient.get(`/api/lead/campaign/${id}`, {
					params: {
						page: paginationModel.page + 1,
						limit: paginationModel.pageSize,
					},
				});
				setLeads(res.data.data ?? []);
				setTotalLeads(res.data.pagination?.total ?? 0);
			} catch (error) {
				showNotification(getErrorMessage(error), "error");
			} finally {
				setLeadsLoading(false);
			}
		};

		fetchLeads();
	}, [id, paginationModel]);

	if (campaignLoading) {
		return <FullScreenLoader />;
	}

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

	return (
		<Box width="100%">
			<Stack
				direction="row"
				alignItems="center"
				justifyContent="space-between"
				mb={3}
				flexWrap="wrap"
				gap={2}
			>
				<Typography variant="h5" fontWeight={700}>
					{campaign.campaignName}
				</Typography>
				<Stack direction="row" spacing={1} alignItems="center">
					<Chip
						label={campaign.campaignStatus}
						color={
							campaign.campaignStatus === "Active"
								? "success"
								: "default"
						}
					/>
					<Chip
						label={campaign.campaignType}
						variant="outlined"
						color="primary"
					/>
				</Stack>
			</Stack>
			<Card variant="outlined" sx={{ mb: 3 }}>
				<CardContent>
					<Typography
						variant="caption"
						color="text.secondary"
						display="block"
						mb={0.5}
					>
						Description
					</Typography>
					<Typography variant="body2">
						{campaign.campaignDescription || "-"}
					</Typography>
				</CardContent>
			</Card>
			<Card variant="outlined" sx={{ mb: 3 }}>
				<CardContent>
					<Typography
						variant="caption"
						color="text.secondary"
						display="block"
						mb={1}
					>
						Assigned Callers
					</Typography>
					<Stack direction="row" flexWrap="wrap" gap={1}>
						{Array.isArray(campaign.assignedToCaller) &&
						campaign.assignedToCaller.length > 0 ? (
							campaign.assignedToCaller.map(
								(caller, index) =>
									typeof caller !== "string" && (
										<Chip
											key={caller._id ?? index}
											label={`${caller.firstName ?? ""} ${caller.lastName ?? ""}`.trim()}
											size="small"
											variant="outlined"
										/>
									)
							)
						) : (
							<Typography variant="body2" color="text.secondary">
								No callers assigned
							</Typography>
						)}
					</Stack>
				</CardContent>
			</Card>
			<Stack mb={2}>
				<Stack
					direction="row"
					alignItems="center"
					justifyContent="space-between"
					mb={2}
				>
					<Stack>
						<Typography variant="h6" fontWeight={600}>
							Leads
						</Typography>
						<Typography variant="caption" color="text.secondary">
							{totalLeads} leads in this campaign
						</Typography>
					</Stack>

					<Tooltip
						title={
							campaign.campaignStatus === "Inactive"
								? "Campaign is inactive"
								: ""
						}
					>
						<span>
							<Button
								variant="contained"
								startIcon={<CloudUploadIcon />}
								onClick={() => setUploadModalOpen(true)}
								disableElevation
								disabled={
									hasPendingUpload === null ||
									campaign.campaignStatus === "Inactive"
								}
								color={hasPendingUpload ? "warning" : "primary"}
							>
								{hasPendingUpload === null
									? "Loading..."
									: hasPendingUpload
										? "Continue Upload"
										: "Add Leads"}
							</Button>
						</span>
					</Tooltip>
				</Stack>
			</Stack>
			{leadsLoading || totalLeads > 0 ? (
				<Box height={600}>
					<DataGrid
						rows={leads}
						columns={columns}
						getRowId={row => row._id}
						rowCount={totalLeads}
						paginationMode="server"
						paginationModel={paginationModel}
						onPaginationModelChange={setPaginationModel}
						pageSizeOptions={[5, 10, 25, 50]}
						loading={leadsLoading}
						disableRowSelectionOnClick
						slotProps={{
							loadingOverlay: {
								variant: "circular-progress",
								noRowsVariant: "circular-progress",
							},
						}}
					/>
				</Box>
			) : (
				<Stack
					alignItems="center"
					justifyContent="center"
					py={10}
					spacing={2}
				>
					<Typography variant="h6" fontWeight={600}>
						No leads in this campaign
					</Typography>

					<Typography
						variant="body2"
						color="text.secondary"
						align="center"
						sx={{ maxWidth: 320 }}
					>
						This campaign doesn&apos;t have any leads yet. Upload an
						Excel file to start calling.
					</Typography>

					<Tooltip
						title={
							campaign.campaignStatus === "Inactive"
								? "Campaign is inactive"
								: ""
						}
					>
						<span>
							<Button
								variant="contained"
								startIcon={<CloudUploadIcon />}
								onClick={() => setUploadModalOpen(true)}
								disableElevation
								disabled={
									hasPendingUpload === null ||
									campaign.campaignStatus === "Inactive"
								}
								color={hasPendingUpload ? "warning" : "primary"}
								sx={{ px: 4 }}
							>
								{hasPendingUpload === null
									? "Loading..."
									: hasPendingUpload
										? "Continue Upload"
										: "Upload Leads"}
							</Button>
						</span>
					</Tooltip>
				</Stack>
			)}
			<LeadUploadModal
				open={uploadModalOpen}
				onClose={() => setUploadModalOpen(false)}
				campaignId={id || ""}
				onSuccess={async () => {
					setUploadModalOpen(false);
					setPaginationModel(prev => ({ ...prev }));

					try {
						const res = await apiClient.get(`/api/campaigns/${id}`);
						setCampaign(res.data.data);
					} catch {
						// not critical
					}

					try {
						const records = await getLeadsByCampaign(id!);
						const hasPending = records.some(
							r => r.type === "valid" && r.status === "pending"
						);
						if (hasPending) {
							setHasPendingUpload(true);
							return;
						}
						const failedRes = await apiClient.get(
							`/api/lead/failed/${id}`
						);
						setHasPendingUpload(failedRes.data.data.length > 0);
					} catch {
						setHasPendingUpload(false);
					}
				}}
			/>
		</Box>
	);
}

export default CampaignDetailsPage;
