import { useState, useMemo, useEffect, useCallback } from "react";
import type { SyntheticEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
	Autocomplete,
	Box,
	Button,
	Chip,
	CircularProgress,
	Collapse,
	LinearProgress,
	MenuItem,
	Paper,
	Select,
	Stack,
	Tab,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Tabs,
	TextField,
	Typography,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import type { GridColDef } from "@mui/x-data-grid";
import type { SelectChangeEvent } from "@mui/material/Select";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import CallMadeOutlinedIcon from "@mui/icons-material/CallMadeOutlined";
import WhatshotOutlinedIcon from "@mui/icons-material/WhatshotOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import StarBorderOutlinedIcon from "@mui/icons-material/StarBorderOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import apiClient from "../config/axios";
import { useNotification } from "../contexts/NotificationContext";
import { getErrorMessage } from "../component/common/index";
import { NoRowsOverlay } from "../component/common/NoRowsOverlay";

type CampaignType = "Bootcamp" | "Admission";
type FilterType = "All" | CampaignType;

interface ApiCampaign {
	_id: string;
	campaignName: string;
	campaignType: CampaignType;
	campaignStatus: "Active" | "Inactive";
	leadCount: number;
}

interface CampaignOption {
	_id: string;
	campaignName: string;
	campaignType: FilterType;
}

interface CallerInfo {
	_id: string;
	firstName: string;
	lastName: string;
}

interface SummaryStats {
	totalLeads: number;
	dialled: number;
	connected: number;
	interested: number;
	hot: number;
	warm: number;
	admitted: number;
	hasBootcamp: boolean;
	hasAdmission: boolean;
}

interface BootcampMemberRow {
	callerId: string;
	caller: CallerInfo;
	dialled: number;
	connected: number;
	interested: number;
	notInterested: number;
}

interface AdmissionMemberRow {
	callerId: string;
	caller: CallerInfo;
	dialled: number;
	connected: number;
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
}

interface PaginatedRows<T> {
	rows: T[];
	total: number;
	page: number;
	pages: number;
}

interface MemberPerfData {
	bootcamp: PaginatedRows<BootcampMemberRow>;
	admission: PaginatedRows<AdmissionMemberRow>;
}

interface BootcampOverall {
	totalLeads: number;
	dialled: number;
	connected: number;
	interested: number;
	notInterested: number;
}

interface AdmissionOverall {
	totalLeads: number;
	dialled: number;
	connected: number;
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
	admitted: number;
}

interface OverallData {
	bootcamp: BootcampOverall | null;
	admission: AdmissionOverall | null;
}

interface LeadStatusData {
	hot: number;
	warm: number;
	cold: number;
	followUp: number;
	wrongNumber: number;
	notDialled: number;
}

interface LeadStatusItem {
	label: string;
	count: number;
	color: string;
	bgColor: string;
}

const LEAD_STATUS_CONFIG: {
	label: string;
	key: keyof LeadStatusData;
	color: string;
	bgColor: string;
}[] = [
	{ label: "Hot leads", key: "hot", color: "#DC2626", bgColor: "#FEE2E2" },
	{ label: "Warm leads", key: "warm", color: "#D97706", bgColor: "#FEF3C7" },
	{ label: "Cold leads", key: "cold", color: "#2563EB", bgColor: "#DBEAFE" },
	{
		label: "Follow-up",
		key: "followUp",
		color: "#7C3AED",
		bgColor: "#EDE9FE",
	},
	{
		label: "Wrong number",
		key: "wrongNumber",
		color: "#4B5563",
		bgColor: "#F3F4F6",
	},
	{
		label: "Not dialled",
		key: "notDialled",
		color: "#9CA3AF",
		bgColor: "#F9FAFB",
	},
];

const PAGE_SIZE = 10;

const fullName = (c: CallerInfo) => `${c.firstName} ${c.lastName}`;
const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
const getTodayIso = () => {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
		.toISOString()
		.slice(0, 10);
};

const TH_LEFT: object = {
	fontSize: 11,
	fontWeight: 700,
	textTransform: "uppercase",
	letterSpacing: "0.06em",
	color: "text.secondary",
	py: 1.5,
	px: 2.5,
	bgcolor: "#FAFAFA",
	borderBottom: "1px solid",
	borderColor: "divider",
	whiteSpace: "nowrap",
};
const TH_CENTER: object = { ...TH_LEFT, textAlign: "center" };
const TD_LEFT: object = {
	fontSize: 13,
	py: 1.75,
	px: 2.5,
	color: "text.primary",
};
const TD_CENTER: object = { ...TD_LEFT, textAlign: "center" };

function StatCard({
	label,
	value,
	sub,
	color,
	icon,
}: {
	label: string;
	value: number;
	sub?: string;
	color: string;
	icon: React.ReactNode;
}) {
	return (
		<Paper
			elevation={0}
			sx={{
				flex: 1,
				minWidth: 0,
				p: "16px 20px",
				borderRadius: 1,
				border: "1px solid",
				borderColor: "divider",
				display: "flex",
				alignItems: "center",
				gap: 2,
			}}
		>
			<Box
				sx={{
					width: 46,
					height: 46,
					borderRadius: "12px",
					bgcolor: `${color}18`,
					color,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					flexShrink: 0,
				}}
			>
				{icon}
			</Box>
			<Box sx={{ minWidth: 0 }}>
				<Typography
					sx={{
						fontSize: 10,
						fontWeight: 700,
						textTransform: "uppercase",
						letterSpacing: "0.07em",
						color: "text.secondary",
						mb: 0.4,
					}}
				>
					{label}
				</Typography>
				<Typography
					sx={{
						fontSize: 26,
						fontWeight: 700,
						color,
						lineHeight: 1,
						mb: sub ? 0.3 : 0,
					}}
				>
					{value}
				</Typography>
				{sub && (
					<Typography sx={{ fontSize: 11, color: "text.secondary" }}>
						{sub}
					</Typography>
				)}
			</Box>
		</Paper>
	);
}

function OverallStatCard({
	label,
	value,
	color = "text.primary",
	bgColor,
}: {
	label: string;
	value: number;
	color?: string;
	bgColor?: string;
}) {
	return (
		<Paper
			elevation={0}
			sx={{
				flex: 1,
				minWidth: 0,
				p: "14px 16px",
				borderRadius: 1,
				border: "1px solid",
				borderColor: "divider",
				bgcolor: bgColor ?? "background.paper",
				display: "flex",
				flexDirection: "column",
				gap: 0.5,
			}}
		>
			<Typography
				sx={{
					fontSize: 10,
					fontWeight: 700,
					textTransform: "uppercase",
					letterSpacing: "0.06em",
					color: "text.secondary",
				}}
			>
				{label}
			</Typography>
			<Typography
				sx={{ fontSize: 24, fontWeight: 700, color, lineHeight: 1.1 }}
			>
				{value}
			</Typography>
		</Paper>
	);
}

function TableCard({
	title,
	children,
	collapsible = false,
	open = true,
	onToggle,
}: {
	title: string;
	children: React.ReactNode;
	collapsible?: boolean;
	open?: boolean;
	onToggle?: () => void;
}) {
	return (
		<Paper
			elevation={0}
			sx={{
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 1,
				overflow: "hidden",
			}}
		>
			<Box
				sx={{
					px: 2.5,
					py: 2,
					borderBottom: open ? "1px solid" : "none",
					borderColor: "divider",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					cursor: collapsible ? "pointer" : "default",
					userSelect: "none",
				}}
				onClick={collapsible ? onToggle : undefined}
			>
				<Typography sx={{ fontSize: 14, fontWeight: 700 }}>
					{title}
				</Typography>
				{collapsible && (
					<ExpandMoreIcon
						sx={{
							fontSize: 20,
							color: "text.secondary",
							transition: "transform 0.2s",
							transform: open ? "rotate(180deg)" : "rotate(0deg)",
						}}
					/>
				)}
			</Box>
			<Collapse in={open}>{children}</Collapse>
		</Paper>
	);
}

function EmptyState({ message }: { message: string }) {
	return (
		<Paper
			elevation={0}
			sx={{
				py: 6,
				textAlign: "center",
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 1,
			}}
		>
			<InfoOutlinedIcon
				sx={{ fontSize: 32, color: "text.disabled", mb: 1 }}
			/>
			<Typography fontSize={13} color="text.secondary">
				{message}
			</Typography>
		</Paper>
	);
}

function TabLoader() {
	return (
		<Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
			<CircularProgress size={32} />
		</Box>
	);
}

function LeadBadge({
	count,
	bg,
	color,
}: {
	count: number;
	bg: string;
	color: string;
}) {
	return (
		<Box sx={{ display: "flex", justifyContent: "center", width: "100%" }}>
			<Chip
				label={count}
				size="small"
				sx={{
					bgcolor: bg,
					color,
					fontWeight: 700,
					fontSize: 12,
					height: 24,
					minWidth: 40,
					borderRadius: "8px",
				}}
			/>
		</Box>
	);
}

function DotHeader({ label, color }: { label: string; color: string }) {
	return (
		<Stack
			direction="row"
			alignItems="center"
			justifyContent="center"
			gap={0.75}
		>
			<Box
				sx={{
					width: 7,
					height: 7,
					borderRadius: "50%",
					bgcolor: color,
				}}
			/>
			{label}
		</Stack>
	);
}

function SectionLabel({ text }: { text: string }) {
	return (
		<Typography
			sx={{
				fontSize: 11,
				fontWeight: 700,
				textTransform: "uppercase",
				letterSpacing: "0.07em",
				color: "text.secondary",
				mt: 0.5,
			}}
		>
			{text}
		</Typography>
	);
}

function BootcampMemberTable({
	data,
	page,
	loading,
	onPageChange,
	open,
	onToggle,
}: {
	data: PaginatedRows<BootcampMemberRow> | null;
	page: number;
	loading: boolean;
	onPageChange: (page: number) => void;
	open: boolean;
	onToggle: () => void;
}) {
	const columns: GridColDef[] = [
		{
			field: "caller",
			headerName: "Calling Member",
			flex: 2,
			sortable: false,
			renderCell: ({ row }) => (
				<Typography fontSize={13} fontWeight={500}>
					{fullName(row.caller)}
				</Typography>
			),
		},
		{
			field: "dialled",
			headerName: "Calls dialled",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<Typography fontSize={13} fontWeight={600}>
					{value}
				</Typography>
			),
		},
		{
			field: "connected",
			headerName: "Connected calls",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<Typography fontSize={13} fontWeight={600}>
					{value}
				</Typography>
			),
		},
		{
			field: "interested",
			headerName: "Interested",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<Typography fontSize={13} fontWeight={600}>
					{value}
				</Typography>
			),
		},
	];

	return (
		<TableCard
			title="Bootcamp Caller performance"
			collapsible
			open={open}
			onToggle={onToggle}
		>
			<DataGrid
				rows={data?.rows ?? []}
				columns={columns}
				getRowId={row => row.callerId}
				rowCount={data?.total ?? 0}
				paginationMode="server"
				paginationModel={{ page, pageSize: PAGE_SIZE }}
				onPaginationModelChange={model => onPageChange(model.page)}
				pageSizeOptions={[PAGE_SIZE]}
				loading={loading}
				disableRowSelectionOnClick
				disableColumnMenu
				autoHeight
				sx={{
					border: 0,
					"& .MuiDataGrid-columnSeparator": { display: "none" },
					"& .MuiDataGrid-cell": {
						display: "flex",
						alignItems: "center",
					},
				}}
				slots={{
					noRowsOverlay: () => (
						<NoRowsOverlay
							icon={GroupOutlinedIcon}
							primaryMessage="No callers found"
							secondaryMessage="No callers are assigned to these bootcamp campaigns."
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
		</TableCard>
	);
}

function AdmissionMemberTable({
	data,
	page,
	loading,
	onPageChange,
	open,
	onToggle,
}: {
	data: PaginatedRows<AdmissionMemberRow> | null;
	page: number;
	loading: boolean;
	onPageChange: (page: number) => void;
	open: boolean;
	onToggle: () => void;
}) {
	const columns: GridColDef[] = [
		{
			field: "caller",
			headerName: "Calling member",
			flex: 2,
			sortable: false,
			renderCell: ({ row }) => (
				<Typography fontSize={13} fontWeight={500}>
					{fullName(row.caller)}
				</Typography>
			),
		},
		{
			field: "dialled",
			headerName: "Dialled",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<Typography fontSize={13} fontWeight={600}>
					{value}
				</Typography>
			),
		},
		{
			field: "connected",
			headerName: "Connected",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<Typography fontSize={13} fontWeight={600}>
					{value}
				</Typography>
			),
		},
		{
			field: "hot",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderHeader: () => <DotHeader label="Hot" color="#DC2626" />,
			renderCell: ({ value }) => (
				<LeadBadge count={value} bg="#FEE2E2" color="#DC2626" />
			),
		},
		{
			field: "warm",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderHeader: () => <DotHeader label="Warm" color="#D97706" />,
			renderCell: ({ value }) => (
				<LeadBadge count={value} bg="#FEF3C7" color="#D97706" />
			),
		},
		{
			field: "cold",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderHeader: () => <DotHeader label="Cold" color="#2563EB" />,
			renderCell: ({ value }) => (
				<LeadBadge count={value} bg="#DBEAFE" color="#2563EB" />
			),
		},
		{
			field: "followUp",
			headerName: "Follow up",
			flex: 1,
			align: "center",
			headerAlign: "center",
			renderCell: ({ value }) => (
				<LeadBadge count={value} bg="#EDE9FE" color="#7C3AED" />
			),
		},
	];

	return (
		<TableCard
			title="Admission Caller performance"
			collapsible
			open={open}
			onToggle={onToggle}
		>
			<DataGrid
				rows={data?.rows ?? []}
				columns={columns}
				getRowId={row => row.callerId}
				rowCount={data?.total ?? 0}
				paginationMode="server"
				paginationModel={{ page, pageSize: PAGE_SIZE }}
				onPaginationModelChange={model => onPageChange(model.page)}
				pageSizeOptions={[PAGE_SIZE]}
				loading={loading}
				disableRowSelectionOnClick
				disableColumnMenu
				autoHeight
				sx={{
					border: 0,
					"& .MuiDataGrid-columnSeparator": { display: "none" },
					"& .MuiDataGrid-cell": {
						display: "flex",
						alignItems: "center",
					},
				}}
				slots={{
					noRowsOverlay: () => (
						<NoRowsOverlay
							icon={GroupOutlinedIcon}
							primaryMessage="No callers found"
							secondaryMessage="No callers are assigned to these admission campaigns."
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
		</TableCard>
	);
}

function BootcampOverallTable({ data }: { data: BootcampOverall }) {
	return (
		<Paper
			elevation={0}
			sx={{
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 1,
				overflow: "hidden",
			}}
		>
			<Box
				sx={{
					px: 2.5,
					py: 2,
					borderBottom: "1px solid",
					borderColor: "divider",
				}}
			>
				<Typography sx={{ fontSize: 14, fontWeight: 700 }}>
					Campaign overview
				</Typography>
			</Box>
			<Box sx={{ p: 2, display: "flex", gap: 1.5 }}>
				<OverallStatCard
					label="Total leads"
					value={data.totalLeads}
					color="#6366F1"
					bgColor="#F5F3FF"
				/>
				<OverallStatCard
					label="Calls dialled"
					value={data.dialled}
					color="#2563EB"
					bgColor="#EFF6FF"
				/>
				<OverallStatCard
					label="Connected calls"
					value={data.connected}
					color="#059669"
					bgColor="#ECFDF5"
				/>
				<OverallStatCard
					label="Interested"
					value={data.interested}
					color="#D97706"
					bgColor="#FFFBEB"
				/>
				<OverallStatCard
					label="Not interested"
					value={data.notInterested}
					color="#DC2626"
					bgColor="#FEF2F2"
				/>
			</Box>
		</Paper>
	);
}

function AdmissionOverallTable({ data }: { data: AdmissionOverall }) {
	return (
		<Paper
			elevation={0}
			sx={{
				border: "1px solid",
				borderColor: "divider",
				borderRadius: 1,
				overflow: "hidden",
			}}
		>
			<Box
				sx={{
					px: 2.5,
					py: 2,
					borderBottom: "1px solid",
					borderColor: "divider",
				}}
			>
				<Typography sx={{ fontSize: 14, fontWeight: 700 }}>
					Admission campaign overview
				</Typography>
			</Box>
			<Box sx={{ px: 2, pt: 2, display: "flex", gap: 1.5 }}>
				<OverallStatCard
					label="Total leads"
					value={data.totalLeads}
					color="#6366F1"
					bgColor="#F5F3FF"
				/>
				<OverallStatCard
					label="Total dialled"
					value={data.dialled}
					color="#2563EB"
					bgColor="#EFF6FF"
				/>
				<OverallStatCard
					label="Connected calls"
					value={data.connected}
					color="#059669"
					bgColor="#ECFDF5"
				/>
				<OverallStatCard
					label="Admitted"
					value={data.admitted}
					color="#7C3AED"
					bgColor="#F5F3FF"
				/>
			</Box>
			<Box sx={{ px: 2, pt: 2 }}>
				<Typography
					sx={{
						fontSize: 10,
						fontWeight: 700,
						textTransform: "uppercase",
						letterSpacing: "0.06em",
						color: "text.disabled",
						mb: 1,
					}}
				>
					Lead qualification
				</Typography>
			</Box>
			<Box sx={{ px: 2, pb: 2, display: "flex", gap: 1.5 }}>
				<OverallStatCard
					label="Hot leads"
					value={data.hot}
					color="#DC2626"
					bgColor="#FEF2F2"
				/>
				<OverallStatCard
					label="Warm leads"
					value={data.warm}
					color="#D97706"
					bgColor="#FFFBEB"
				/>
				<OverallStatCard
					label="Cold leads"
					value={data.cold}
					color="#2563EB"
					bgColor="#EFF6FF"
				/>
				<OverallStatCard
					label="Follow-ups"
					value={data.followUp}
					color="#7C3AED"
					bgColor="#F5F3FF"
				/>
			</Box>
		</Paper>
	);
}

function LeadStatusPage({ data }: { data: LeadStatusData | null }) {
	if (!data) return <EmptyState message="No lead status data available." />;

	const rows: LeadStatusItem[] = LEAD_STATUS_CONFIG.map(cfg => ({
		label: cfg.label,
		count: data[cfg.key] ?? 0,
		color: cfg.color,
		bgColor: cfg.bgColor,
	}));

	const total = rows.reduce((s, r) => s + r.count, 0);
	const priority = rows.filter(r =>
		["Hot leads", "Warm leads", "Cold leads", "Follow-up"].includes(r.label)
	);
	const others = rows.filter(r =>
		["Wrong number", "Not dialled"].includes(r.label)
	);

	return (
		<Stack gap={2.5}>
			<Paper
				elevation={0}
				sx={{
					p: 3,
					border: "1px solid",
					borderColor: "divider",
					borderRadius: 1,
				}}
			>
				<Stack
					direction="row"
					alignItems="center"
					justifyContent="space-between"
					mb={3}
				>
					<Typography sx={{ fontSize: 15, fontWeight: 700 }}>
						Lead qualification distribution
					</Typography>
					<Chip
						label={`${total} total leads`}
						size="small"
						sx={{
							fontWeight: 600,
							fontSize: 12,
							bgcolor: "grey.100",
							color: "text.secondary",
							height: 26,
							borderRadius: "8px",
							px: 0.5,
						}}
					/>
				</Stack>
				<Stack gap={2.25}>
					{rows.map(row => {
						const share = pct(row.count, total);
						return (
							<Box key={row.label}>
								<Stack
									direction="row"
									alignItems="center"
									justifyContent="space-between"
									mb={0.75}
								>
									<Stack
										direction="row"
										alignItems="center"
										gap={1.25}
									>
										<Box
											sx={{
												width: 9,
												height: 9,
												borderRadius: "50%",
												bgcolor: row.color,
												flexShrink: 0,
											}}
										/>
										<Typography
											sx={{
												fontSize: 13,
												fontWeight: 500,
												color: "text.secondary",
											}}
										>
											{row.label}
										</Typography>
									</Stack>
									<Stack
										direction="row"
										alignItems="center"
										gap={1.5}
									>
										<Typography
											sx={{
												fontSize: 12,
												color: "text.disabled",
											}}
										>
											{share}%
										</Typography>
										<Chip
											label={row.count}
											size="small"
											sx={{
												bgcolor: row.bgColor,
												color: row.color,
												fontWeight: 700,
												fontSize: 12,
												height: 22,
												minWidth: 38,
												borderRadius: "6px",
											}}
										/>
									</Stack>
								</Stack>
								<LinearProgress
									variant="determinate"
									value={share}
									sx={{
										height: 8,
										borderRadius: 99,
										bgcolor: "grey.100",
										"& .MuiLinearProgress-bar": {
											bgcolor: row.color,
											borderRadius: 99,
										},
									}}
								/>
							</Box>
						);
					})}
				</Stack>
				<Stack
					direction="row"
					flexWrap="wrap"
					gap={2.5}
					mt={3}
					pt={2.5}
					sx={{ borderTop: "1px solid", borderColor: "divider" }}
				>
					{rows.map(row => (
						<Stack
							key={row.label}
							direction="row"
							alignItems="center"
							gap={0.75}
						>
							<Box
								sx={{
									width: 8,
									height: 8,
									borderRadius: "50%",
									bgcolor: row.color,
								}}
							/>
							<Typography
								sx={{ fontSize: 11, color: "text.secondary" }}
							>
								{row.label}: <strong>{row.count}</strong>
							</Typography>
						</Stack>
					))}
				</Stack>
			</Paper>

			<Stack direction={{ xs: "column", md: "row" }} gap={2}>
				<Paper
					elevation={0}
					sx={{
						flex: 1,
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							px: 2.5,
							py: 2,
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Typography sx={{ fontSize: 14, fontWeight: 700 }}>
							Priority breakdown
						</Typography>
					</Box>
					<Table>
						<TableHead>
							<TableRow>
								<TableCell sx={TH_LEFT}>Category</TableCell>
								<TableCell sx={TH_CENTER}>Count</TableCell>
								<TableCell sx={TH_CENTER}>Share</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{priority.map(row => (
								<TableRow
									key={row.label}
									hover
									sx={{ "&:last-child td": { border: 0 } }}
								>
									<TableCell sx={TD_LEFT}>
										<Chip
											label={row.label}
											size="small"
											sx={{
												bgcolor: row.bgColor,
												color: row.color,
												fontWeight: 600,
												fontSize: 11,
												height: 22,
												borderRadius: "6px",
											}}
										/>
									</TableCell>
									<TableCell
										sx={{ ...TD_CENTER, fontWeight: 700 }}
									>
										{row.count}
									</TableCell>
									<TableCell sx={TD_CENTER}>
										<Typography
											sx={{
												fontSize: 12,
												color: "text.secondary",
											}}
										>
											{pct(row.count, total)}%
										</Typography>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</Paper>

				<Paper
					elevation={0}
					sx={{
						flex: 1,
						border: "1px solid",
						borderColor: "divider",
						borderRadius: 1,
						overflow: "hidden",
					}}
				>
					<Box
						sx={{
							px: 2.5,
							py: 2,
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Typography sx={{ fontSize: 14, fontWeight: 700 }}>
							Unreachable & pending
						</Typography>
					</Box>
					<Table>
						<TableHead>
							<TableRow>
								<TableCell sx={TH_LEFT}>Category</TableCell>
								<TableCell sx={TH_CENTER}>Count</TableCell>
								<TableCell sx={TH_CENTER}>Share</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{others.map(row => (
								<TableRow
									key={row.label}
									hover
									sx={{ "&:last-child td": { border: 0 } }}
								>
									<TableCell sx={TD_LEFT}>
										{row.label}
									</TableCell>
									<TableCell
										sx={{ ...TD_CENTER, fontWeight: 700 }}
									>
										{row.count}
									</TableCell>
									<TableCell sx={TD_CENTER}>
										<Typography
											sx={{
												fontSize: 12,
												color: "text.secondary",
											}}
										>
											{pct(row.count, total)}%
										</Typography>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</Paper>
			</Stack>
		</Stack>
	);
}

export default function CampaignReports() {
	const [searchParams] = useSearchParams();
	const { showNotification } = useNotification();
	const todayIso = getTodayIso();
	const urlCampaignId = searchParams.get("campaignId");

	const [campaigns, setCampaigns] = useState<ApiCampaign[]>([]);
	const [campaignsLoading, setCampaignsLoading] = useState(true);
	const [campaignSearch, setCampaignSearch] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [inputDisplayValue, setInputDisplayValue] = useState("");
	const [campaignPage, setCampaignPage] = useState(1);
	const [hasMoreCampaigns, setHasMoreCampaigns] = useState(true);

	const [summaryStats, setSummaryStats] = useState<SummaryStats | null>(null);
	const [memberPerf, setMemberPerf] = useState<MemberPerfData | null>(null);
	const [overallData, setOverallData] = useState<OverallData | null>(null);
	const [leadStatusData, setLeadStatusData] = useState<LeadStatusData | null>(
		null
	);

	const [statsLoading, setStatsLoading] = useState(false);
	const [memberLoading, setMemberLoading] = useState(false);
	const [overallLoading, setOverallLoading] = useState(false);
	const [statusLoading, setStatusLoading] = useState(false);

	const [bootcampPage, setBootcampPage] = useState(0);
	const [admissionPage, setAdmissionPage] = useState(0);

	const [bootcampOpen, setBootcampOpen] = useState(false);
	const [admissionOpen, setAdmissionOpen] = useState(false);

	const [draftCampaign, setDraftCampaign] = useState<CampaignOption | null>(
		null
	);
	const [draftType, setDraftType] = useState<FilterType>("All");
	const [draftFromDate, setDraftFromDate] = useState("");
	const [draftToDate, setDraftToDate] = useState("");

	const [appliedCampaignId, setAppliedCampaignId] = useState("all");
	const [appliedType, setAppliedType] = useState<FilterType>("All");
	const [appliedFromDate, setAppliedFromDate] = useState("");
	const [appliedToDate, setAppliedToDate] = useState("");
	const [hasApplied, setHasApplied] = useState(false);
	const [activeTab, setActiveTab] = useState(0);
	const [autoApplied, setAutoApplied] = useState(false);

	const hasAnyFilter =
		draftCampaign !== null ||
		draftType !== "All" ||
		draftFromDate !== "" ||
		draftToDate !== "";

	const CAMPAIGN_OPTIONS: CampaignOption[] = useMemo(
		() => [
			{ _id: "all", campaignName: "All campaigns", campaignType: "All" },
			...campaigns.map(c => ({
				_id: c._id,
				campaignName: c.campaignName,
				campaignType: c.campaignType as FilterType,
			})),
		],
		[campaigns]
	);

	const buildParams = useCallback(
		(
			campaignId: string,
			type: FilterType,
			fromDate: string,
			toDate: string
		) => ({
			campaignId: campaignId !== "all" ? campaignId : undefined,
			type: type !== "All" ? type : undefined,
			fromDate: fromDate || undefined,
			toDate: toDate || undefined,
		}),
		[]
	);

	const fetchStats = useCallback(
		async (
			campaignId: string,
			type: FilterType,
			fromDate: string,
			toDate: string
		) => {
			setStatsLoading(true);
			try {
				const res = await apiClient.get("/api/reports/stats", {
					params: buildParams(campaignId, type, fromDate, toDate),
				});
				setSummaryStats(res.data.data);
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
				throw err;
			} finally {
				setStatsLoading(false);
			}
		},
		[buildParams, showNotification]
	);

	const fetchMemberPerf = useCallback(
		async (
			campaignId: string,
			type: FilterType,
			fromDate: string,
			toDate: string,
			bPage: number,
			aPage: number
		) => {
			setMemberLoading(true);
			try {
				const res = await apiClient.get(
					"/api/reports/member-performance",
					{
						params: {
							...buildParams(campaignId, type, fromDate, toDate),
							page: Math.max(bPage, aPage) + 1,
							limit: PAGE_SIZE,
						},
					}
				);
				setMemberPerf({
					bootcamp: res.data.data.bootcamp,
					admission: res.data.data.admission,
				});
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
			} finally {
				setMemberLoading(false);
			}
		},
		[buildParams, showNotification]
	);

	const fetchOverall = useCallback(
		async (
			campaignId: string,
			type: FilterType,
			fromDate: string,
			toDate: string
		) => {
			setOverallLoading(true);
			try {
				const res = await apiClient.get("/api/reports/overall", {
					params: buildParams(campaignId, type, fromDate, toDate),
				});
				setOverallData(res.data.data);
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
			} finally {
				setOverallLoading(false);
			}
		},
		[buildParams, showNotification]
	);

	const fetchLeadStatus = useCallback(
		async (campaignId: string, type: FilterType) => {
			setStatusLoading(true);
			try {
				const res = await apiClient.get("/api/reports/lead-status", {
					params: buildParams(campaignId, type, "", ""),
				});
				setLeadStatusData(res.data.data);
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
			} finally {
				setStatusLoading(false);
			}
		},
		[buildParams, showNotification]
	);

	useEffect(() => {
		const t = setTimeout(() => setDebouncedSearch(campaignSearch), 400);
		return () => clearTimeout(t);
	}, [campaignSearch]);

	useEffect(() => {
		setCampaigns([]);
		setCampaignPage(1);
		setHasMoreCampaigns(true);
		fetchCampaigns(debouncedSearch, 1, false);
	}, [debouncedSearch]);

	const fetchCampaigns = useCallback(
		async (search: string, page: number, append: boolean) => {
			setCampaignsLoading(true);
			try {
				const res = await apiClient.get(
					"/api/campaigns/get-campaigns",
					{
						params: {
							page,
							limit: 10,
							search: search || undefined,
						},
					}
				);
				const list: ApiCampaign[] = res.data.data ?? [];
				setCampaigns(prev => (append ? [...prev, ...list] : list));

				const totalPages = res.data.pagination?.pages ?? 1;
				setHasMoreCampaigns(page < totalPages);

				if (page === 1 && urlCampaignId && !autoApplied) {
					const found = list.find(c => c._id === urlCampaignId);
					if (found) {
						const opt: CampaignOption = {
							_id: found._id,
							campaignName: found.campaignName,
							campaignType: found.campaignType,
						};
						setDraftCampaign(opt);
						setDraftType(found.campaignType);
						setInputDisplayValue(found.campaignName);
						setAppliedCampaignId(found._id);
						setAppliedType(found.campaignType);
						setAppliedFromDate("");
						setAppliedToDate("");
						setHasApplied(true);
						setActiveTab(0);
						setBootcampPage(0);
						setAdmissionPage(0);
						setBootcampOpen(false);
						setAdmissionOpen(false);
						setAutoApplied(true);

						Promise.all([
							fetchStats(found._id, found.campaignType, "", ""),
							fetchMemberPerf(
								found._id,
								found.campaignType,
								"",
								"",
								0,
								0
							),
						]).catch(() => {
							// errors already handled inside each fetch function
						});
					}
				}
			} catch (err) {
				showNotification(getErrorMessage(err), "error");
			} finally {
				setCampaignsLoading(false);
			}
		},
		[
			urlCampaignId,
			autoApplied,
			showNotification,
			fetchStats,
			fetchMemberPerf,
		]
	);

	useEffect(() => {
		if (campaignPage > 1)
			fetchCampaigns(debouncedSearch, campaignPage, true);
	}, [campaignPage]);

	const onTabChange = useCallback(
		(_: React.SyntheticEvent, v: number) => {
			setActiveTab(v);

			if (v === 0 && !memberPerf) {
				fetchMemberPerf(
					appliedCampaignId,
					appliedType,
					appliedFromDate,
					appliedToDate,
					0,
					0
				);
			}
			if (v === 1 && !overallData) {
				fetchOverall(
					appliedCampaignId,
					appliedType,
					appliedFromDate,
					appliedToDate
				);
			}
			if (v === 2 && !leadStatusData) {
				fetchLeadStatus(appliedCampaignId, appliedType);
			}
		},
		[
			appliedCampaignId,
			appliedType,
			appliedFromDate,
			appliedToDate,
			memberPerf,
			overallData,
			leadStatusData,
			fetchMemberPerf,
			fetchOverall,
			fetchLeadStatus,
		]
	);

	const onCampaignChange = (
		_: SyntheticEvent,
		value: CampaignOption | null
	) => {
		setDraftCampaign(value);
		setDraftType(
			value && value._id !== "all"
				? (value.campaignType as CampaignType)
				: "All"
		);
	};

	const onTypeChange = (e: SelectChangeEvent) => {
		setDraftType(e.target.value as FilterType);
		setDraftCampaign(null);
		setInputDisplayValue("");
		setCampaignSearch("");
	};

	const onFromDateChange = (v: string) => {
		const clamped = !v || v > todayIso ? todayIso : v;
		setDraftFromDate(clamped);
		if (draftToDate && clamped > draftToDate) setDraftToDate(clamped);
	};

	const onToDateChange = (v: string) => {
		const clamped = !v || v > todayIso ? todayIso : v;
		if (draftFromDate && clamped < draftFromDate) {
			setDraftToDate(draftFromDate);
			return;
		}
		setDraftToDate(clamped);
	};

	const applyFilters = async () => {
		const campaignId = draftCampaign?._id ?? "all";
		setAppliedCampaignId(campaignId);
		setAppliedType(draftType);
		setAppliedFromDate(draftFromDate);
		setAppliedToDate(draftToDate);
		setHasApplied(true);
		setActiveTab(0);
		setBootcampPage(0);
		setAdmissionPage(0);
		setBootcampOpen(false);
		setAdmissionOpen(false);

		setSummaryStats(null);
		setMemberPerf(null);
		setOverallData(null);
		setLeadStatusData(null);

		await Promise.all([
			fetchStats(campaignId, draftType, draftFromDate, draftToDate),
			fetchMemberPerf(
				campaignId,
				draftType,
				draftFromDate,
				draftToDate,
				0,
				0
			),
		]);
	};

	const resetFilters = () => {
		setDraftCampaign(null);
		setDraftType("All");
		setDraftFromDate("");
		setDraftToDate("");
		setInputDisplayValue("");
		setCampaignSearch("");
		setAppliedCampaignId("all");
		setAppliedType("All");
		setAppliedFromDate("");
		setAppliedToDate("");
		setHasApplied(false);
		setActiveTab(0);
		setBootcampPage(0);
		setAdmissionPage(0);
		setBootcampOpen(false);
		setAdmissionOpen(false);
		setSummaryStats(null);
		setMemberPerf(null);
		setOverallData(null);
		setLeadStatusData(null);
	};

	const onBootcampPageChange = (page: number) => {
		setBootcampPage(page);
		fetchMemberPerf(
			appliedCampaignId,
			appliedType,
			appliedFromDate,
			appliedToDate,
			page,
			admissionPage
		);
	};

	const onAdmissionPageChange = (page: number) => {
		setAdmissionPage(page);
		fetchMemberPerf(
			appliedCampaignId,
			appliedType,
			appliedFromDate,
			appliedToDate,
			bootcampPage,
			page
		);
	};

	const selectedCampaign = useMemo(
		() =>
			appliedCampaignId !== "all"
				? (campaigns.find(c => c._id === appliedCampaignId) ?? null)
				: null,
		[campaigns, appliedCampaignId]
	);

	const visibleCampaigns = useMemo(() => {
		if (selectedCampaign) return [selectedCampaign];
		return campaigns.filter(
			c => appliedType === "All" || c.campaignType === appliedType
		);
	}, [selectedCampaign, campaigns, appliedType]);

	const effectiveType = useMemo<FilterType>(() => {
		if (selectedCampaign) return selectedCampaign.campaignType;
		if (appliedType !== "All") return appliedType;
		const types = [...new Set(visibleCampaigns.map(c => c.campaignType))];
		return types.length === 1 ? types[0] : "All";
	}, [selectedCampaign, appliedType, visibleCampaigns]);

	const initialLoading = statsLoading || memberLoading;

	const TAB_LABELS = ["Member performance", "Overall report", "Lead status"];

	return (
		<Box>
			<Stack
				direction={{ xs: "column", lg: "row" }}
				gap={2}
				alignItems={{ xs: "stretch", lg: "center" }}
				mb={2}
			>
				<Autocomplete
					options={CAMPAIGN_OPTIONS}
					value={draftCampaign}
					onChange={onCampaignChange}
					inputValue={inputDisplayValue}
					onInputChange={(_, value, reason) => {
						setInputDisplayValue(value);
						if (reason === "input") setCampaignSearch(value);
						else if (reason === "clear") setCampaignSearch("");
					}}
					filterOptions={x => x}
					getOptionLabel={o => o.campaignName}
					isOptionEqualToValue={(o, v) => o._id === v._id}
					loading={campaignsLoading}
					clearOnEscape
					size="small"
					sx={{ flex: 2, minWidth: 0 }}
					ListboxProps={{
						onScroll: (e: React.SyntheticEvent) => {
							const el = e.currentTarget;
							if (
								!campaignsLoading &&
								hasMoreCampaigns &&
								el.scrollTop + el.clientHeight >=
									el.scrollHeight - 40
							) {
								setCampaignPage(p => p + 1);
							}
						},
					}}
					renderOption={(props, option) => (
						<Box component="li" {...props} key={option._id}>
							<Stack
								direction="row"
								alignItems="center"
								justifyContent="space-between"
								width="100%"
								gap={1}
							>
								<Typography
									fontSize={13}
									sx={{
										flex: 1,
										overflow: "hidden",
										textOverflow: "ellipsis",
										whiteSpace: "nowrap",
									}}
								>
									{option.campaignName}
								</Typography>
								{option._id !== "all" && (
									<Chip
										label={option.campaignType}
										size="small"
										sx={{
											flexShrink: 0,
											fontSize: 10,
											height: 18,
											borderRadius: "6px",
											bgcolor:
												option.campaignType ===
												"Bootcamp"
													? "#DBEAFE"
													: "#D1FAE5",
											color:
												option.campaignType ===
												"Bootcamp"
													? "#1D4ED8"
													: "#065F46",
										}}
									/>
								)}
							</Stack>
						</Box>
					)}
					renderInput={params => (
						<TextField
							{...params}
							size="small"
							placeholder="Search or select campaign..."
						/>
					)}
				/>

				<Select
					size="small"
					value={draftType}
					onChange={onTypeChange}
					displayEmpty
					disabled={!!draftCampaign && draftCampaign._id !== "all"}
					sx={{ flex: 1, minWidth: 120 }}
				>
					<MenuItem value="All">All types</MenuItem>
					<MenuItem value="Bootcamp">Bootcamp</MenuItem>
					<MenuItem value="Admission">Admission</MenuItem>
				</Select>

				<TextField
					size="small"
					type="date"
					label="From date"
					value={draftFromDate}
					onChange={e => onFromDateChange(e.target.value)}
					InputLabelProps={{ shrink: true }}
					inputProps={{ max: todayIso }}
					sx={{ flex: 1, minWidth: 150 }}
				/>
				<TextField
					size="small"
					type="date"
					label="To date"
					value={draftToDate}
					onChange={e => onToDateChange(e.target.value)}
					InputLabelProps={{ shrink: true }}
					inputProps={{
						max: todayIso,
						min: draftFromDate || undefined,
					}}
					sx={{ flex: 1, minWidth: 150 }}
				/>

				{hasAnyFilter && (
					<Stack direction="row" gap={1.25} flexShrink={0}>
						<Button
							variant="contained"
							onClick={applyFilters}
							disabled={initialLoading}
							sx={{
								textTransform: "none",
								borderRadius: 1,
								px: 2.5,
								fontWeight: 600,
								boxShadow: "none",
							}}
						>
							Apply
						</Button>
						<Button
							variant="outlined"
							onClick={resetFilters}
							disabled={initialLoading}
							sx={{
								textTransform: "none",
								borderRadius: 1,
								px: 2.5,
								fontWeight: 600,
							}}
						>
							Reset
						</Button>
					</Stack>
				)}
			</Stack>

			{!hasApplied ? (
				<Box
					sx={{
						flex: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						minHeight: "calc(100vh - 220px)",
					}}
				>
					<Box sx={{ textAlign: "center", maxWidth: 360 }}>
						<Box
							sx={{
								width: 80,
								height: 80,
								borderRadius: "50%",
								bgcolor: "#EFF6FF",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								mx: "auto",
								mb: 2.5,
							}}
						>
							<AssessmentOutlinedIcon
								sx={{ fontSize: 40, color: "#2563EB" }}
							/>
						</Box>
						<Typography
							sx={{
								fontSize: 17,
								fontWeight: 700,
								color: "text.primary",
								mb: 1,
							}}
						>
							No report loaded yet
						</Typography>
						<Typography
							sx={{
								fontSize: 13.5,
								color: "text.secondary",
								lineHeight: 1.7,
								mb: 2.5,
							}}
						>
							Choose a campaign or filter type above, then click{" "}
							<strong>Apply</strong> to generate your report.
						</Typography>
					</Box>
				</Box>
			) : initialLoading ? (
				// Full page spinner only on first apply — subsequent tab loads show inline
				<Box sx={{ py: 10, display: "flex", justifyContent: "center" }}>
					<CircularProgress size={36} />
				</Box>
			) : (
				<>
					{/* ── Stat cards ── */}
					{summaryStats &&
						(effectiveType === "All" ? (
							<Stack gap={1.5} mb={2.5}>
								<Box
									sx={{
										display: "grid",
										gridTemplateColumns: "repeat(3, 1fr)",
										gap: 1.5,
									}}
								>
									<StatCard
										label="Total leads"
										value={summaryStats.totalLeads}
										color="#6366F1"
										icon={<PeopleAltOutlinedIcon />}
									/>
									<StatCard
										label="Calls dialled"
										value={summaryStats.dialled}
										color="#2563EB"
										icon={<PhoneOutlinedIcon />}
										sub="this period"
									/>
									<StatCard
										label="Connected"
										value={summaryStats.connected}
										color="#059669"
										icon={<CallMadeOutlinedIcon />}
										sub={`${pct(summaryStats.connected, summaryStats.dialled)}% connect rate`}
									/>
								</Box>
								{summaryStats.hasAdmission && (
									<Box>
										<Typography
											sx={{
												fontSize: 10,
												fontWeight: 700,
												textTransform: "uppercase",
												letterSpacing: "0.06em",
												color: "text.disabled",
												mb: 1,
											}}
										>
											Admission campaigns
										</Typography>
										<Box
											sx={{
												display: "grid",
												gridTemplateColumns:
													"repeat(3, 1fr)",
												gap: 1.5,
											}}
										>
											<StatCard
												label="Hot leads"
												value={summaryStats.hot}
												color="#DC2626"
												icon={<WhatshotOutlinedIcon />}
											/>
											<StatCard
												label="Warm leads"
												value={summaryStats.warm}
												color="#D97706"
												icon={<BoltOutlinedIcon />}
											/>
											<StatCard
												label="Admitted"
												value={summaryStats.admitted}
												color="#7C3AED"
												icon={<SchoolOutlinedIcon />}
											/>
										</Box>
									</Box>
								)}
							</Stack>
						) : (
							<Box
								sx={{
									display: "grid",
									gridTemplateColumns: `repeat(${effectiveType === "Bootcamp" ? 4 : 6}, 1fr)`,
									gap: 1.5,
									mb: 2.5,
								}}
							>
								<StatCard
									label="Total leads"
									value={summaryStats.totalLeads}
									color="#6366F1"
									icon={<PeopleAltOutlinedIcon />}
								/>
								<StatCard
									label="Calls dialled"
									value={summaryStats.dialled}
									color="#2563EB"
									icon={<PhoneOutlinedIcon />}
									sub="this period"
								/>
								<StatCard
									label="Connected"
									value={summaryStats.connected}
									color="#059669"
									icon={<CallMadeOutlinedIcon />}
									sub={`${pct(summaryStats.connected, summaryStats.dialled)}% connect rate`}
								/>
								{effectiveType === "Admission" ? (
									<>
										<StatCard
											label="Hot leads"
											value={summaryStats.hot}
											color="#DC2626"
											icon={<WhatshotOutlinedIcon />}
										/>
										<StatCard
											label="Warm leads"
											value={summaryStats.warm}
											color="#D97706"
											icon={<BoltOutlinedIcon />}
										/>
										<StatCard
											label="Admitted"
											value={summaryStats.admitted}
											color="#7C3AED"
											icon={<SchoolOutlinedIcon />}
										/>
									</>
								) : (
									<StatCard
										label="Interested"
										value={summaryStats.interested}
										color="#DC2626"
										icon={<StarBorderOutlinedIcon />}
										sub={`${pct(summaryStats.interested, summaryStats.connected)}% of connected`}
									/>
								)}
							</Box>
						))}

					<Box
						sx={{
							mb: 2.5,
							borderBottom: "1px solid",
							borderColor: "divider",
						}}
					>
						<Tabs
							value={activeTab}
							onChange={onTabChange}
							sx={{
								"& .MuiTab-root": {
									textTransform: "none",
									fontSize: 13.5,
									fontWeight: 500,
									minHeight: 44,
									px: 0,
									mr: 3.5,
								},
								"& .Mui-selected": { fontWeight: 700 },
								"& .MuiTabs-indicator": {
									height: 3,
									borderRadius: "3px 3px 0 0",
								},
							}}
						>
							{TAB_LABELS.map((label, i) => (
								<Tab key={i} label={label} disableRipple />
							))}
						</Tabs>
					</Box>

					<Stack gap={2.5}>
						{activeTab === 0 &&
							(memberLoading ? (
								<TabLoader />
							) : (
								<>
									{(effectiveType === "Bootcamp" ||
										effectiveType === "All") && (
										<>
											{effectiveType === "All" && (
												<SectionLabel text="Bootcamp campaigns" />
											)}
											<BootcampMemberTable
												data={
													memberPerf?.bootcamp ?? null
												}
												page={bootcampPage}
												loading={memberLoading}
												onPageChange={
													onBootcampPageChange
												}
												open={bootcampOpen}
												onToggle={() =>
													setBootcampOpen(p => !p)
												}
											/>
										</>
									)}
									{(effectiveType === "Admission" ||
										effectiveType === "All") && (
										<>
											{effectiveType === "All" && (
												<SectionLabel text="Admission campaigns" />
											)}
											<AdmissionMemberTable
												data={
													memberPerf?.admission ??
													null
												}
												page={admissionPage}
												loading={memberLoading}
												onPageChange={
													onAdmissionPageChange
												}
												open={admissionOpen}
												onToggle={() =>
													setAdmissionOpen(p => !p)
												}
											/>
										</>
									)}
								</>
							))}
						{activeTab === 1 &&
							(overallLoading ? (
								<TabLoader />
							) : (
								<>
									{(effectiveType === "Bootcamp" ||
										effectiveType === "All") &&
										overallData?.bootcamp && (
											<>
												{effectiveType === "All" && (
													<SectionLabel text="Bootcamp campaigns" />
												)}
												<BootcampOverallTable
													data={overallData.bootcamp}
												/>
											</>
										)}
									{(effectiveType === "Admission" ||
										effectiveType === "All") &&
										overallData?.admission && (
											<>
												{effectiveType === "All" && (
													<SectionLabel text="Admission campaigns" />
												)}
												<AdmissionOverallTable
													data={overallData.admission}
												/>
											</>
										)}
									{!overallData?.bootcamp &&
										!overallData?.admission && (
											<EmptyState message="No overall data for the selected filters." />
										)}
								</>
							))}

						{/* Tab 3 — Lead status */}
						{activeTab === 2 &&
							(statusLoading ? (
								<TabLoader />
							) : (
								<LeadStatusPage data={leadStatusData} />
							))}
					</Stack>
				</>
			)}
		</Box>
	);
}
