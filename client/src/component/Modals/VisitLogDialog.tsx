import { useEffect, useState } from "react";
import {
	Alert,
	Box,
	Button,
	Chip,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	Divider,
	FormControl,
	Grid,
	IconButton,
	InputAdornment,
	InputLabel,
	MenuItem,
	Select,
	TextField,
	Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import StoreOutlinedIcon from "@mui/icons-material/StoreOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import apiClient from "../../config/axios";
import { getErrorMessage } from "../common/index";
import { useNotification } from "../../contexts/NotificationContext";
import type {
	LocationResult,
	InstituteVisitFormData,
	ShopVisitFormData,
	NewInstituteForm,
	NewShopForm,
} from "../../types/index";
import {
	EMPTY_INSTITUTE_FORM,
	EMPTY_SHOP_FORM,
	EMPTY_NEW_INSTITUTE,
	EMPTY_NEW_SHOP,
	OUTCOMES,
} from "../../types/index";

interface VisitLogDialogProps {
	open: boolean;
	onClose: () => void;
	assignmentId: string;
	prefillLocation?: {
		_id: string;
		name: string;
		city: string;
		locationType: string;
	};
	onSuccess?: () => void;
}
// ── Component
function VisitLogDialog({
	open,
	onClose,
	assignmentId,
	prefillLocation,
	onSuccess,
}: VisitLogDialogProps) {
	const { showNotification } = useNotification();

	const [searchQuery, setSearchQuery] = useState("");
	const [searchResults, setSearchResults] = useState<LocationResult[]>([]);
	const [searching, setSearching] = useState(false);
	const [selectedLocation, setSelectedLocation] =
		useState<LocationResult | null>(null);
	const [searchDone, setSearchDone] = useState(false);

	// "create-institute" | "create-shop" | null
	const [createMode, setCreateMode] = useState<
		"create-institute" | "create-shop" | null
	>(null);
	const [newInstForm, setNewInstForm] =
		useState<NewInstituteForm>(EMPTY_NEW_INSTITUTE);
	const [newShopForm, setNewShopForm] = useState<NewShopForm>(EMPTY_NEW_SHOP);
	const [creating, setCreating] = useState(false);

	const [activeType, setActiveType] = useState<"institute" | "shop">(
		(prefillLocation?.locationType as "institute" | "shop") ?? "institute"
	);

	const [instituteForm, setInstituteForm] =
		useState<InstituteVisitFormData>(EMPTY_INSTITUTE_FORM);
	const [shopForm, setShopForm] =
		useState<ShopVisitFormData>(EMPTY_SHOP_FORM);
	const [submitting, setSubmitting] = useState(false);

	// ── Reset on close
	useEffect(() => {
		if (open && prefillLocation) {
			setActiveType(
				(prefillLocation.locationType as "institute" | "shop") ??
					"institute"
			);
			setSearchQuery(prefillLocation.name);
			triggerSearch(prefillLocation.name);
		}
		if (!open) {
			setSearchQuery("");
			setSearchResults([]);
			setSelectedLocation(null);
			setSearchDone(false);
			setCreateMode(null);
			setNewInstForm(EMPTY_NEW_INSTITUTE);
			setNewShopForm(EMPTY_NEW_SHOP);
			setInstituteForm(EMPTY_INSTITUTE_FORM);
			setShopForm(EMPTY_SHOP_FORM);
		}
	}, [open]);

	const triggerSearch = async (q: string) => {
		const query = q.trim();
		if (!query) return;
		setSearching(true);
		setSearchDone(false);
		setSelectedLocation(null);
		setCreateMode(null);
		try {
			const res = await apiClient.get("/api/outreach/locations/search", {
				params: { q: query },
			});
			setSearchResults(res.data.data ?? []);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
			setSearchResults([]);
		} finally {
			setSearching(false);
			setSearchDone(true);
		}
	};

	const handleSearch = () => triggerSearch(searchQuery);

	const handleSelectLocation = (loc: LocationResult) => {
		setSelectedLocation(loc);
		setCreateMode(null);
		setActiveType(loc.locationType);

		if (loc.locationType === "shop") {
			setShopForm(prev => ({
				...prev,
				locationId: loc._id,
				locationName: loc.name,
				city: loc.city,
				pointOfContact: loc.pointOfContact ?? "",
				contactName: loc.shopContact?.name ?? "",
				contactEmail: loc.shopContact?.email ?? "",
				contactPhone: loc.shopContact?.phone ?? "",
				activityType: loc.activityType ?? "",
			}));
		} else {
			const primaryContact = loc.contactDetails?.[0];
			setInstituteForm(prev => ({
				...prev,
				locationId: loc._id,
				locationName: loc.name,
				city: loc.city,
				board: loc.board ?? "",
				ownershipType: loc.ownershipType ?? "",
				contactPersonName: primaryContact?.name ?? "",
				contactPersonEmail: primaryContact?.email ?? "",
				contactPersonPhone: primaryContact?.phone ?? "",
				studentsPlus2: loc.studentsCount?.plus2?.toString() ?? "0",
				studentsNonMed:
					loc.studentsCount?.nonMedical?.toString() ?? "0",
				studentsCommerce:
					loc.studentsCount?.commerce?.toString() ?? "0",
				studentsArts: loc.studentsCount?.arts?.toString() ?? "0",
			}));
		}
	};

	// ── Create location
	const handleCreateLocation = async () => {
		setCreating(true);
		try {
			const payload =
				createMode === "create-institute"
					? {
							name: newInstForm.name,
							city: newInstForm.city,
							address: newInstForm.address,
							locationType: "institute",
							instituteDetails: {
								board: newInstForm.board || undefined,
								ownershipType:
									newInstForm.ownershipType || undefined,
								contactDetails: [
									{
										name: newInstForm.contactName,
										email: newInstForm.contactEmail,
										phone: newInstForm.contactPhone,
									},
								],
							},
						}
					: {
							name: newShopForm.name,
							city: newShopForm.city,
							address: newShopForm.address,
							locationType: "shop",
							shopDetails: {
								pointOfContact:
									newShopForm.pointOfContact || undefined,
								activityType:
									newShopForm.activityType || undefined,
								contactDetails: {
									name: newShopForm.contactName,
									email: newShopForm.contactEmail,
									phone: newShopForm.contactPhone,
								},
							},
						};

			const res = await apiClient.post(
				"/api/outreach/locations",
				payload
			);
			const created = res.data.data as LocationResult;

			// Add to results and auto-select
			setSearchResults(prev => [created, ...prev]);
			handleSelectLocation(created);
			setCreateMode(null);
			showNotification("Location created successfully", "success");
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setCreating(false);
		}
	};

	const setInstField = (key: keyof InstituteVisitFormData, value: string) =>
		setInstituteForm(prev => ({ ...prev, [key]: value }));

	const setShopField = (key: keyof ShopVisitFormData, value: string) =>
		setShopForm(prev => ({ ...prev, [key]: value }));

	const setNewInstField = (key: keyof NewInstituteForm, value: string) =>
		setNewInstForm(prev => ({ ...prev, [key]: value }));

	const setNewShopField = (key: keyof NewShopForm, value: string) =>
		setNewShopForm(prev => ({ ...prev, [key]: value }));

	// ── Submit visit
	const handleSubmit = async () => {
		setSubmitting(true);
		try {
			if (activeType === "shop") {
				await apiClient.post(
					`/api/outreach/my-assignments/${assignmentId}/visits`,
					{
						...shopForm,
						travelKm: Number(shopForm.travelKm),
						locationType: "shop",
					}
				);
			} else {
				await apiClient.post(
					`/api/outreach/my-assignments/${assignmentId}/visits`,
					{
						...instituteForm,
						studentsPlus2: Number(instituteForm.studentsPlus2),
						studentsNonMed: Number(instituteForm.studentsNonMed),
						studentsCommerce: Number(
							instituteForm.studentsCommerce
						),
						studentsArts: Number(instituteForm.studentsArts),
						travelKm: Number(instituteForm.travelKm),
						locationType: "institute",
					}
				);
			}
			showNotification("Visit report submitted successfully", "success");
			onSuccess?.();
			onClose();
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		} finally {
			setSubmitting(false);
		}
	};

	const showForm = selectedLocation !== null;

	// ── Shared visit form fields
	const renderSharedFields = (
		form: InstituteVisitFormData | ShopVisitFormData,
		setField: (key: never, value: string) => void
	) => (
		<>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Follow Up Date"
					type="date"
					value={form.followUpDate}
					onChange={e =>
						setField("followUpDate" as never, e.target.value)
					}
					slotProps={{ inputLabel: { shrink: true } }}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Travel (km)"
					type="number"
					value={form.travelKm}
					onChange={e =>
						setField("travelKm" as never, e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<FormControl fullWidth size="small">
					<InputLabel>Reason for Visit</InputLabel>
					<Select
						value={form.reasonForVisit}
						label="Reason for Visit"
						onChange={e =>
							setField("reasonForVisit" as never, e.target.value)
						}
					>
						<MenuItem value="Initial Visit">Initial Visit</MenuItem>
						<MenuItem value="Revisit">Revisit</MenuItem>
						<MenuItem value="For conducting test">
							For Conducting Test
						</MenuItem>
						<MenuItem value="For Certificates distribution">
							Certificate Distribution
						</MenuItem>
						<MenuItem value="For Conducting Session">
							For Conducting Session
						</MenuItem>
						<MenuItem value="Telephonic">Telephonic</MenuItem>
						<MenuItem value="Other">Other</MenuItem>
					</Select>
				</FormControl>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<FormControl fullWidth size="small">
					<InputLabel>Outcome</InputLabel>
					<Select
						value={form.outcome}
						label="Outcome"
						onChange={e =>
							setField("outcome" as never, e.target.value)
						}
					>
						{OUTCOMES.map(o => (
							<MenuItem key={o} value={o}>
								{o}
							</MenuItem>
						))}
					</Select>
				</FormControl>
			</Grid>
			<Grid size={{ xs: 12 }}>
				<TextField
					fullWidth
					size="small"
					label="Travel Details"
					value={form.travelDetails}
					onChange={e =>
						setField("travelDetails" as never, e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12 }}>
				<TextField
					fullWidth
					size="small"
					label="Remarks"
					multiline
					rows={3}
					value={form.remarks}
					onChange={e => setField("remarks" as never, e.target.value)}
				/>
			</Grid>
		</>
	);

	// ── Institute visit form
	const renderInstituteForm = () => (
		<Grid container spacing={2}>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Date of Visit"
					type="date"
					value={instituteForm.date}
					onChange={e => setInstField("date", e.target.value)}
					slotProps={{ inputLabel: { shrink: true } }}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Location Name"
					value={instituteForm.locationName}
					disabled
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="City"
					value={instituteForm.city}
					disabled
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<FormControl fullWidth size="small">
					<InputLabel>Board</InputLabel>
					<Select
						value={instituteForm.board}
						label="Board"
						onChange={e => setInstField("board", e.target.value)}
					>
						<MenuItem value="">None</MenuItem>
						<MenuItem value="CBSE">CBSE</MenuItem>
						<MenuItem value="ICSE">ICSE</MenuItem>
						<MenuItem value="State">State</MenuItem>
					</Select>
				</FormControl>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<FormControl fullWidth size="small">
					<InputLabel>Ownership Type</InputLabel>
					<Select
						value={instituteForm.ownershipType}
						label="Ownership Type"
						onChange={e =>
							setInstField("ownershipType", e.target.value)
						}
					>
						<MenuItem value="">None</MenuItem>
						<MenuItem value="Private">Private</MenuItem>
						<MenuItem value="Government">Government</MenuItem>
						<MenuItem value="Semi-Government">
							Semi-Government
						</MenuItem>
					</Select>
				</FormControl>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Person"
					value={instituteForm.contactPersonName}
					onChange={e =>
						setInstField("contactPersonName", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Email"
					value={instituteForm.contactPersonEmail}
					onChange={e =>
						setInstField("contactPersonEmail", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Phone"
					value={instituteForm.contactPersonPhone}
					onChange={e =>
						setInstField("contactPersonPhone", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 3 }}>
				<TextField
					fullWidth
					size="small"
					label="Students in +2"
					type="number"
					value={instituteForm.studentsPlus2}
					onChange={e =>
						setInstField("studentsPlus2", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 3 }}>
				<TextField
					fullWidth
					size="small"
					label="Non Medical"
					type="number"
					value={instituteForm.studentsNonMed}
					onChange={e =>
						setInstField("studentsNonMed", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 3 }}>
				<TextField
					fullWidth
					size="small"
					label="Commerce"
					type="number"
					value={instituteForm.studentsCommerce}
					onChange={e =>
						setInstField("studentsCommerce", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 3 }}>
				<TextField
					fullWidth
					size="small"
					label="Arts"
					type="number"
					value={instituteForm.studentsArts}
					onChange={e => setInstField("studentsArts", e.target.value)}
				/>
			</Grid>
			{renderSharedFields(instituteForm, setInstField as never)}
		</Grid>
	);

	// ── Shop visit form
	const renderShopForm = () => (
		<Grid container spacing={2}>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Date of Visit"
					type="date"
					value={shopForm.date}
					onChange={e => setShopField("date", e.target.value)}
					slotProps={{ inputLabel: { shrink: true } }}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Shop Name"
					value={shopForm.locationName}
					disabled
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="City"
					value={shopForm.city}
					disabled
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<TextField
					fullWidth
					size="small"
					label="Point of Contact"
					value={shopForm.pointOfContact}
					onChange={e =>
						setShopField("pointOfContact", e.target.value)
					}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 6 }}>
				<FormControl fullWidth size="small">
					<InputLabel>Activity Type</InputLabel>
					<Select
						value={shopForm.activityType}
						label="Activity Type"
						onChange={e =>
							setShopField("activityType", e.target.value)
						}
					>
						<MenuItem value="">None</MenuItem>
						<MenuItem value="installation">Installation</MenuItem>
						<MenuItem value="agreement">Agreement</MenuItem>
						<MenuItem value="both">Both</MenuItem>
					</Select>
				</FormControl>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Name"
					value={shopForm.contactName}
					onChange={e => setShopField("contactName", e.target.value)}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Email"
					value={shopForm.contactEmail}
					onChange={e => setShopField("contactEmail", e.target.value)}
				/>
			</Grid>
			<Grid size={{ xs: 12, sm: 4 }}>
				<TextField
					fullWidth
					size="small"
					label="Contact Phone"
					value={shopForm.contactPhone}
					onChange={e => setShopField("contactPhone", e.target.value)}
				/>
			</Grid>
			{renderSharedFields(shopForm, setShopField as never)}
		</Grid>
	);

	// ── Create Institute mini-form
	const renderCreateInstituteForm = () => (
		<Box>
			<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
				<IconButton size="small" onClick={() => setCreateMode(null)}>
					<ArrowBackIcon fontSize="small" />
				</IconButton>
				<Typography fontWeight={600} fontSize={14}>
					Create New Institute
				</Typography>
			</Box>
			<Grid container spacing={2}>
				<Grid size={{ xs: 12, sm: 6 }}>
					<TextField
						fullWidth
						size="small"
						label="Institute Name *"
						value={newInstForm.name}
						onChange={e => setNewInstField("name", e.target.value)}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<TextField
						fullWidth
						size="small"
						label="City *"
						value={newInstForm.city}
						onChange={e => setNewInstField("city", e.target.value)}
					/>
				</Grid>
				<Grid size={{ xs: 12 }}>
					<TextField
						fullWidth
						size="small"
						label="Address"
						value={newInstForm.address}
						onChange={e =>
							setNewInstField("address", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<FormControl fullWidth size="small">
						<InputLabel>Board</InputLabel>
						<Select
							value={newInstForm.board}
							label="Board"
							onChange={e =>
								setNewInstField("board", e.target.value)
							}
						>
							<MenuItem value="">None</MenuItem>
							<MenuItem value="CBSE">CBSE</MenuItem>
							<MenuItem value="ICSE">ICSE</MenuItem>
							<MenuItem value="State">State</MenuItem>
						</Select>
					</FormControl>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<FormControl fullWidth size="small">
						<InputLabel>Ownership Type</InputLabel>
						<Select
							value={newInstForm.ownershipType}
							label="Ownership Type"
							onChange={e =>
								setNewInstField("ownershipType", e.target.value)
							}
						>
							<MenuItem value="">None</MenuItem>
							<MenuItem value="Private">Private</MenuItem>
							<MenuItem value="Government">Government</MenuItem>
							<MenuItem value="Semi-Government">
								Semi-Government
							</MenuItem>
						</Select>
					</FormControl>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Person"
						value={newInstForm.contactName}
						onChange={e =>
							setNewInstField("contactName", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Email"
						value={newInstForm.contactEmail}
						onChange={e =>
							setNewInstField("contactEmail", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Phone"
						value={newInstForm.contactPhone}
						onChange={e =>
							setNewInstField("contactPhone", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12 }}>
					<Box
						sx={{
							display: "flex",
							gap: 1,
							justifyContent: "flex-end",
						}}
					>
						<Button
							size="small"
							variant="outlined"
							onClick={() => setCreateMode(null)}
						>
							Cancel
						</Button>
						<Button
							size="small"
							variant="contained"
							onClick={handleCreateLocation}
							disabled={
								!newInstForm.name ||
								!newInstForm.city ||
								creating
							}
							sx={{ minWidth: 100 }}
						>
							{creating ? (
								<CircularProgress size={14} />
							) : (
								"Create & Select"
							)}
						</Button>
					</Box>
				</Grid>
			</Grid>
		</Box>
	);

	// ── Create Shop mini-form
	const renderCreateShopForm = () => (
		<Box>
			<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
				<IconButton size="small" onClick={() => setCreateMode(null)}>
					<ArrowBackIcon fontSize="small" />
				</IconButton>
				<Typography fontWeight={600} fontSize={14}>
					Create New Shop
				</Typography>
			</Box>
			<Grid container spacing={2}>
				<Grid size={{ xs: 12, sm: 6 }}>
					<TextField
						fullWidth
						size="small"
						label="Shop Name *"
						value={newShopForm.name}
						onChange={e => setNewShopField("name", e.target.value)}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<TextField
						fullWidth
						size="small"
						label="City *"
						value={newShopForm.city}
						onChange={e => setNewShopField("city", e.target.value)}
					/>
				</Grid>
				<Grid size={{ xs: 12 }}>
					<TextField
						fullWidth
						size="small"
						label="Address"
						value={newShopForm.address}
						onChange={e =>
							setNewShopField("address", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<TextField
						fullWidth
						size="small"
						label="Point of Contact"
						value={newShopForm.pointOfContact}
						onChange={e =>
							setNewShopField("pointOfContact", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6 }}>
					<FormControl fullWidth size="small">
						<InputLabel>Activity Type</InputLabel>
						<Select
							value={newShopForm.activityType}
							label="Activity Type"
							onChange={e =>
								setNewShopField("activityType", e.target.value)
							}
						>
							<MenuItem value="">None</MenuItem>
							<MenuItem value="installation">
								Installation
							</MenuItem>
							<MenuItem value="agreement">Agreement</MenuItem>
							<MenuItem value="both">Both</MenuItem>
						</Select>
					</FormControl>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Name"
						value={newShopForm.contactName}
						onChange={e =>
							setNewShopField("contactName", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Email"
						value={newShopForm.contactEmail}
						onChange={e =>
							setNewShopField("contactEmail", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 4 }}>
					<TextField
						fullWidth
						size="small"
						label="Contact Phone"
						value={newShopForm.contactPhone}
						onChange={e =>
							setNewShopField("contactPhone", e.target.value)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12 }}>
					<Box
						sx={{
							display: "flex",
							gap: 1,
							justifyContent: "flex-end",
						}}
					>
						<Button
							size="small"
							variant="outlined"
							onClick={() => setCreateMode(null)}
						>
							Cancel
						</Button>
						<Button
							size="small"
							variant="contained"
							onClick={handleCreateLocation}
							disabled={
								!newShopForm.name ||
								!newShopForm.city ||
								creating
							}
							sx={{ minWidth: 100 }}
						>
							{creating ? (
								<CircularProgress size={14} />
							) : (
								"Create & Select"
							)}
						</Button>
					</Box>
				</Grid>
			</Grid>
		</Box>
	);

	return (
		<Dialog
			open={open}
			onClose={onClose}
			maxWidth="md"
			fullWidth
			PaperProps={{ sx: { borderRadius: 2 } }}
		>
			<DialogTitle
				sx={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					py: 1.5,
					px: 3,
				}}
			>
				<Typography fontWeight={600} fontSize={16}>
					{createMode === "create-institute"
						? "New Visit Report · Create Institute"
						: createMode === "create-shop"
							? "New Visit Report · Create Shop"
							: "New Visit Report"}
				</Typography>
				<IconButton size="small" onClick={onClose}>
					<CloseIcon fontSize="small" />
				</IconButton>
			</DialogTitle>

			<Divider />

			<DialogContent sx={{ px: 3, pt: 2.5, pb: 1 }}>
				{/* ── Create location forms */}
				{createMode === "create-institute" &&
					renderCreateInstituteForm()}
				{createMode === "create-shop" && renderCreateShopForm()}

				{/* ── Search + results (hidden during create or after selection) */}
				{!createMode && !showForm && (
					<>
						<Typography
							fontSize={12}
							color="text.secondary"
							mb={0.75}
						>
							Search for existing center / location
						</Typography>
						<Box sx={{ display: "flex", gap: 1, mb: 1.5 }}>
							<TextField
								fullWidth
								size="small"
								placeholder="Search by name or city..."
								value={searchQuery}
								onChange={e => setSearchQuery(e.target.value)}
								onKeyDown={e =>
									e.key === "Enter" && handleSearch()
								}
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
								size="small"
								onClick={handleSearch}
								disabled={searching}
								sx={{
									whiteSpace: "nowrap",
									px: 2.5,
									flexShrink: 0,
								}}
							>
								{searching ? (
									<CircularProgress size={14} />
								) : (
									"Search"
								)}
							</Button>
						</Box>

						{searchDone && (
							<Box sx={{ mb: 2 }}>
								{searchResults.length > 0 ? (
									<Box
										sx={{
											border: "0.5px solid",
											borderColor: "divider",
											borderRadius: 1.5,
											overflow: "hidden",
											mb: 1.5,
										}}
									>
										{searchResults.map(
											(
												loc: LocationResult,
												idx: number
											) => {
												const isSelected =
													(
														selectedLocation as LocationResult | null
													)?._id === loc._id;
												return (
													<Box
														key={loc._id}
														onClick={() =>
															handleSelectLocation(
																loc
															)
														}
														sx={{
															display: "flex",
															alignItems:
																"center",
															justifyContent:
																"space-between",
															px: 2,
															py: 1.25,
															cursor: "pointer",
															borderBottom:
																idx <
																searchResults.length -
																	1
																	? "0.5px solid"
																	: "none",
															borderColor:
																"divider",
															bgcolor: isSelected
																? "action.selected"
																: "background.paper",
															"&:hover": {
																bgcolor:
																	"action.hover",
															},
															transition:
																"background 0.15s",
														}}
													>
														<Box>
															<Typography
																fontSize={13}
																fontWeight={500}
															>
																{loc.name}
															</Typography>
															<Typography
																fontSize={11}
																color="text.secondary"
															>
																{loc.city} ·{" "}
																<Box
																	component="span"
																	sx={{
																		color:
																			loc.locationType ===
																			"shop"
																				? "secondary.main"
																				: "primary.main",
																		fontWeight: 500,
																	}}
																>
																	{
																		loc.locationType
																	}
																</Box>
																{loc.board
																	? ` · ${loc.board}`
																	: ""}
															</Typography>
														</Box>
														{isSelected ? (
															<CheckCircleOutlineIcon
																fontSize="small"
																color="success"
															/>
														) : (
															<Chip
																label="Select"
																size="small"
																variant="outlined"
																sx={{
																	fontSize: 11,
																}}
															/>
														)}
													</Box>
												);
											}
										)}
									</Box>
								) : (
									<Alert
										severity="info"
										sx={{ mb: 1.5, fontSize: 13 }}
									>
										No existing location found for &quot;
										{searchQuery}&quot;.
									</Alert>
								)}

								{/* ── Create buttons — only when no results */}
								{searchResults.length === 0 && (
									<Box
										sx={{ display: "flex", gap: 1, mt: 1 }}
									>
										<Button
											size="small"
											variant="outlined"
											startIcon={
												<SchoolOutlinedIcon fontSize="small" />
											}
											onClick={() => {
												setNewInstForm({
													...EMPTY_NEW_INSTITUTE,
													name: searchQuery,
												});
												setCreateMode(
													"create-institute"
												);
											}}
											sx={{ fontSize: 12 }}
										>
											Create Institute
										</Button>
										<Button
											size="small"
											variant="outlined"
											color="secondary"
											startIcon={
												<StoreOutlinedIcon fontSize="small" />
											}
											onClick={() => {
												setNewShopForm({
													...EMPTY_NEW_SHOP,
													name: searchQuery,
												});
												setCreateMode("create-shop");
											}}
											sx={{ fontSize: 12 }}
										>
											Create Shop
										</Button>
									</Box>
								)}
							</Box>
						)}
					</>
				)}

				{/* ── Visit form (after location selected) */}
				{showForm && !createMode && (
					<>
						{activeType === "shop"
							? renderShopForm()
							: renderInstituteForm()}
					</>
				)}
			</DialogContent>

			<Divider />

			<DialogActions sx={{ px: 3, py: 1.5 }}>
				<Button variant="outlined" onClick={onClose} size="small">
					Cancel
				</Button>
				{!createMode && (
					<Button
						variant="contained"
						size="small"
						onClick={handleSubmit}
						disabled={!showForm || submitting}
						sx={{ minWidth: 90 }}
					>
						{submitting ? <CircularProgress size={14} /> : "Submit"}
					</Button>
				)}
			</DialogActions>
		</Dialog>
	);
}

export default VisitLogDialog;
