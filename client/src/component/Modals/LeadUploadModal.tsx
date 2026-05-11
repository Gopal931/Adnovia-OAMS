import { useRef, useState, useEffect } from "react";
import {
	Dialog,
	DialogContent,
	DialogActions,
	Button,
	Stack,
	IconButton,
	Divider,
	Typography,
	Box,
	Stepper,
	Step,
	StepLabel,
	DialogTitle,
	CircularProgress,
	LinearProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import DownloadIcon from "@mui/icons-material/Download";
import { useNotification } from "../../contexts/NotificationContext";
import {
	saveLeads,
	getLeadsByCampaign,
	clearInvalidLeads,
	markLeadsAsUploaded,
	getPendingBatches,
} from "../../utils/db";
import apiClient from "../../config/axios";
import { isAxiosError } from "axios";
import { Paper } from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { LEAD_UPLOAD_STEPS, LEAD_UPLOAD_BATCH_SIZE } from "../../constants";
import { useAuth } from "../../contexts/AuthContext";
import {
	setClearingFlag,
	removeClearingFlag,
	isClearingPending,
} from "../../utils/uploadCleanup";
interface Props {
	open: boolean;
	onClose: () => void;
	campaignId?: string;
	isGlobal?: boolean;
	onSuccess: () => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
	if (isAxiosError(err)) {
		return err.response?.data?.message || err.message || fallback;
	}

	return err instanceof Error ? err.message : fallback;
};

export default function LeadUploadModal({
	open,
	onClose,
	campaignId,
	isGlobal,
	onSuccess,
}: Props) {
	const { showNotification } = useNotification();

	const dbKey = isGlobal ? "global" : campaignId!;

	const { user } = useAuth();
	const userId = user?._id ?? "";

	const fileInputRef = useRef<HTMLInputElement>(null);
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [isProcessing, setIsProcessing] = useState(false);
	const [activeStep, setActiveStep] = useState(0);
	const [validLeads, setValidLeads] = useState<Record<string, unknown>[]>([]);
	const [invalidLeads, setInvalidLeads] = useState<Record<string, unknown>[]>(
		[]
	);
	const [fixedFile, setFixedFile] = useState<File | null>(null);
	const fixedFileInputRef = useRef<HTMLInputElement>(null);
	const [uploadProgress, setUploadProgress] = useState({
		current: 0,
		total: 0,
		uploaded: 0,
	});
	const [isUploading, setIsUploading] = useState(false);
	const [uploadError, setUploadError] = useState<string | null>(null);
	const [isRestoring, setIsRestoring] = useState(true);
	const [failedLeads, setFailedLeads] = useState<Record<string, unknown>[]>(
		[]
	);
	const [isUploadComplete, setIsUploadComplete] = useState(false);
	const [isDone, setIsDone] = useState(false);
	const [uploadSessionId, setUploadSessionId] = useState<string>("");

	useEffect(() => {
		if (!open) return;
		setIsDone(false);
		setIsRestoring(true);

		const restoreState = async () => {
			try {
				if (isClearingPending(userId, dbKey)) {
					const worker = new Worker(
						new URL(
							"../../workers/clearWorker.ts",
							import.meta.url
						),
						{ type: "module" }
					);
					worker.postMessage({ userId, campaignId: dbKey });
					worker.onmessage = e => {
						if (e.data.type === "DONE") {
							removeClearingFlag(userId, dbKey);
						}
						worker.terminate();
					};
					setIsRestoring(false);
					return;
				}
				const records = await getLeadsByCampaign(userId, dbKey);
				const sessionFromDB =
					records.find(r => r.uploadSessionId)?.uploadSessionId ?? "";
				setUploadSessionId(sessionFromDB);

				if (records.length > 0) {
					const valid = records
						.filter(r => r.type === "valid")
						.map(r => r.data);
					const invalid = records
						.filter(r => r.type === "invalid")
						.map(r => r.data);
					setValidLeads(valid);
					setInvalidLeads(invalid);

					const hasUploaded = records.some(
						r => r.type === "valid" && r.status === "uploaded"
					);
					const hasPending = records.some(
						r => r.type === "valid" && r.status === "pending"
					);

					if (hasUploaded && hasPending) {
						let backendUploaded = 0;
						try {
							const statsRes = await apiClient.get(
								`/api/lead/session-stats/${dbKey}?uploadSessionId=${sessionFromDB}`
							);
							backendUploaded = statsRes.data.uploaded ?? 0;
						} catch (err) {
							showNotification(
								getErrorMessage(
									err,
									"Failed to restore upload progress"
								),
								"error"
							);
						}
						setUploadProgress(prev => ({
							...prev,
							uploaded: backendUploaded,
						}));
						try {
							const failedRes = await apiClient.get(
								`/api/lead/failed/${dbKey}`,
								{ params: { uploadSessionId: sessionFromDB } }
							);
							setFailedLeads(failedRes.data.data);
						} catch (err) {
							showNotification(
								getErrorMessage(
									err,
									"Failed to restore failed leads"
								),
								"error"
							);
						}

						setActiveStep(2);
					} else if (hasUploaded && !hasPending) {
						let backendUploaded = valid.length;
						try {
							const statsRes = await apiClient.get(
								`/api/lead/session-stats/${dbKey}?uploadSessionId=${sessionFromDB}`
							);
							backendUploaded = statsRes.data.uploaded ?? 0;
						} catch (err) {
							showNotification(
								getErrorMessage(
									err,
									"Failed to restore completed upload progress"
								),
								"error"
							);
						}
						setUploadProgress(prev => ({
							...prev,
							uploaded: backendUploaded,
						}));
						setIsUploadComplete(true);
						setActiveStep(2);
						try {
							const failedRes = await apiClient.get(
								`/api/lead/failed/${dbKey}`,
								{
									params: { uploadSessionId: sessionFromDB },
								}
							);
							setFailedLeads(failedRes.data.data);
						} catch (err) {
							showNotification(
								getErrorMessage(
									err,
									"Failed to restore completed failed leads"
								),
								"error"
							);
						}
					} else {
						setActiveStep(1);
					}
				}
			} finally {
				setIsRestoring(false);
			}
		};

		restoreState();
	}, [open, dbKey]);

	const handleClose = () => {
		setValidLeads([]);
		setInvalidLeads([]);
		setFixedFile(null);
		setActiveStep(0);
		setFailedLeads([]);
		setIsUploadComplete(false);
		if (fileInputRef.current) fileInputRef.current.value = "";
		if (fixedFileInputRef.current) fixedFileInputRef.current.value = "";
		onClose();
	};

	const handleClearAll = () => {
		setValidLeads([]);
		setInvalidLeads([]);
		setFixedFile(null);
		setActiveStep(0);
		setFailedLeads([]);
		setIsUploadComplete(false);
		if (fileInputRef.current) fileInputRef.current.value = "";
		if (fixedFileInputRef.current) fixedFileInputRef.current.value = "";

		setClearingFlag(userId, dbKey);
		const worker = new Worker(
			new URL("../../workers/clearWorker.ts", import.meta.url),
			{ type: "module" }
		);
		worker.postMessage({ userId, campaignId: dbKey });
		worker.onmessage = e => {
			if (e.data.type === "DONE") {
				removeClearingFlag(userId, dbKey);
			}
			worker.terminate();
		};
	};

	const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		const isExcel =
			file.type ===
				"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
			file.name.endsWith(".xlsx") ||
			file.name.endsWith(".xls");

		if (!isExcel) {
			showNotification("Please upload a valid Excel file", "error");
			e.target.value = "";
			return;
		}
		let sessionId = "";
		try {
			const { data } = await apiClient.get("/api/lead/session");
			sessionId = data.uploadSessionId;
			setUploadSessionId(sessionId);
		} catch {
			showNotification(
				"Failed to start upload session. Please try again.",
				"error"
			);
			e.target.value = "";
			return;
		}

		setSelectedFile(file);
		setIsProcessing(true);

		const worker = new Worker(
			new URL("../../workers/leadWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage(file);

		worker.onmessage = async e => {
			const { type, valid, invalid, message } = e.data;
			if (type === "DONE") {
				try {
					if (valid.length > 0) {
						for (
							let i = 0;
							i < valid.length;
							i += LEAD_UPLOAD_BATCH_SIZE
						) {
							const batch = valid.slice(
								i,
								i + LEAD_UPLOAD_BATCH_SIZE
							);
							const batchNumber =
								Math.floor(i / LEAD_UPLOAD_BATCH_SIZE) + 1;
							await saveLeads(
								batch,
								userId,
								dbKey,
								"valid",
								batchNumber,
								sessionId
							);
						}
					}
					if (invalid.length > 0) {
						await saveLeads(
							invalid,
							userId,
							dbKey,
							"invalid",
							0,
							sessionId
						);
					}
					await loadLeadsFromDB();
					setActiveStep(1);
				} catch {
					showNotification("Failed to save leads ", "error");
				} finally {
					setIsProcessing(false);
					worker.terminate();
				}
			} else if (type === "ERROR") {
				setIsProcessing(false);
				showNotification(message, "error");
				worker.terminate();
			}
		};
	};

	const handleDownloadTemplate = () => {
		const link = document.createElement("a");
		link.href = "/lead_template.xlsx";
		link.download = "lead_template.xlsx";
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		showNotification("Template downloaded successfully", "success");
	};

	const handleFixedFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		const isExcel =
			file.type ===
				"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
			file.type === "application/vnd.ms-excel" ||
			file.name.endsWith(".xlsx") ||
			file.name.endsWith(".xls");

		if (!isExcel) {
			showNotification("Please upload a valid Excel file", "error");
			e.target.value = "";
			return;
		}

		setFixedFile(file);
		setIsProcessing(true);

		const worker = new Worker(
			new URL("../../workers/leadWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage(file);

		worker.onmessage = async e => {
			const { type, valid, invalid, message } = e.data;
			if (type === "DONE") {
				try {
					await clearInvalidLeads(userId, dbKey);
					const timestamp = Date.now();
					const currentSessionId = uploadSessionId;
					if (valid.length > 0) {
						const existingRecords = await getLeadsByCampaign(
							userId,
							dbKey
						);
						const maxBatch = existingRecords
							.filter(r => r.type === "valid")
							.reduce(
								(max, r) => Math.max(max, r.batchNumber ?? 0),
								0
							);

						const renamedValid = valid.map(
							(lead: Record<string, unknown>) => ({
								...lead,
								id: `fix-${timestamp}-${lead.id}`,
							})
						);
						for (
							let i = 0;
							i < renamedValid.length;
							i += LEAD_UPLOAD_BATCH_SIZE
						) {
							const batch = renamedValid.slice(
								i,
								i + LEAD_UPLOAD_BATCH_SIZE
							);
							const batchNumber =
								maxBatch +
								Math.floor(i / LEAD_UPLOAD_BATCH_SIZE) +
								1;
							await saveLeads(
								batch,
								userId,
								dbKey,
								"valid",
								batchNumber,
								currentSessionId
							);
						}
					}
					if (invalid.length > 0) {
						const renamedInvalid = invalid.map(
							(lead: Record<string, unknown>) => ({
								...lead,
								id: `fix-${timestamp}-${lead.id}`,
							})
						);
						await saveLeads(
							renamedInvalid,
							userId,
							dbKey,
							"invalid",
							0,
							currentSessionId
						);
					}

					await loadLeadsFromDB();

					showNotification(
						`Fixed file processed: ${valid.length} valid, ${invalid.length} still invalid`,
						"success"
					);
				} catch {
					showNotification("Failed to process fixed file", "error");
				} finally {
					setIsProcessing(false);
					worker.terminate();
				}
			} else if (type === "ERROR") {
				setIsProcessing(false);
				if (fixedFileInputRef.current)
					fixedFileInputRef.current.value = "";
				showNotification(message, "error");
				worker.terminate();
			}
		};
	};

	const handleDownload = (type: "valid" | "invalid") => {
		const rows = type === "valid" ? validLeads : invalidLeads;
		if (rows.length === 0) return;

		const EXCLUDE_KEYS = new Set([
			"id",
			"Status",
			"errorDetails",
			"errors",
		]);

		const cleanedRows = rows.map((row: Record<string, unknown>) => {
			const rest = Object.fromEntries(
				Object.entries(row).filter(([key]) => !EXCLUDE_KEYS.has(key))
			);

			if (type === "valid") return rest;

			return { ...rest, "Error Details": row.errors };
		});

		const worker = new Worker(
			new URL("../../workers/downloadWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage({
			rows: cleanedRows,
			fileName:
				type === "valid" ? "valid_leads.xlsx" : "invalid_leads.xlsx",
		});

		worker.onmessage = e => {
			const { buffer, fileName } = e.data;
			const blob = new Blob([buffer], {
				type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = fileName;
			link.click();
			URL.revokeObjectURL(url);
			worker.terminate();
		};
	};

	const loadLeadsFromDB = async () => {
		const records = await getLeadsByCampaign(userId, dbKey);
		const valid = records.filter(r => r.type === "valid").map(r => r.data);
		const invalid = records
			.filter(r => r.type === "invalid")
			.map(r => r.data);
		setValidLeads(valid);
		setInvalidLeads(invalid);
	};

	const handleSaveLeads = async () => {
		setIsUploading(true);
		setUploadError(null);

		try {
			const pendingBatches = await getPendingBatches(userId, dbKey);

			if (pendingBatches.size === 0) {
				let alreadySaved = 0;
				let alreadyFailed: Record<string, unknown>[] = [];

				try {
					const statsRes = await apiClient.get(
						`/api/lead/session-stats/${dbKey}?uploadSessionId=${uploadSessionId}`
					);
					alreadySaved = statsRes.data.uploaded ?? 0;
					setUploadProgress(prev => ({
						...prev,
						uploaded: alreadySaved,
					}));
				} catch (err) {
					showNotification(
						getErrorMessage(err, "Failed to fetch upload lead"),
						"error"
					);
				}

				try {
					const res = await apiClient.get(
						`/api/lead/failed/${dbKey}`,
						{ params: { uploadSessionId } }
					);
					alreadyFailed = res.data.data ?? [];
					setFailedLeads(alreadyFailed);
				} catch (err) {
					setFailedLeads([]);
					showNotification(
						getErrorMessage(err, "Failed to fetch failed leads"),
						"error"
					);
				}

				if (alreadySaved === 0) {
					showNotification(
						"No leads were saved. Please check failed leads.",
						"error"
					);
				} else if (alreadyFailed.length > 0) {
					showNotification(
						`${alreadySaved} leads saved, ${alreadyFailed.length} failed.`,
						"warning"
					);
				} else {
					showNotification(
						`${alreadySaved} leads uploaded successfully.`,
						"success"
					);
				}

				setIsUploadComplete(true);
				return;
			}

			const allRecords = await getLeadsByCampaign(userId, dbKey);
			const totalBatches = new Set(
				allRecords
					.filter(r => r.type === "valid")
					.map(r => r.batchNumber)
			).size;

			let alreadyUploaded = 0;
			try {
				const statsRes = await apiClient.get(
					`/api/lead/session-stats/${dbKey}?uploadSessionId=${uploadSessionId}`
				);
				alreadyUploaded = statsRes.data.uploaded ?? 0;
			} catch (err) {
				showNotification(
					getErrorMessage(err, "Failed to fetch upload lead"),
					"error"
				);
			}

			setUploadProgress({
				current: 0,
				total: pendingBatches.size,
				uploaded: alreadyUploaded,
			});

			let totalUploaded = alreadyUploaded;
			const accumulatedFailed: Record<string, unknown>[] = [];

			const sortedBatchNumbers = Array.from(pendingBatches.keys()).sort(
				(a, b) => a - b
			);

			for (const batchNumber of sortedBatchNumbers) {
				const batch = pendingBatches.get(batchNumber)!;

				setUploadProgress(prev => ({
					...prev,
					current: batchNumber,
				}));

				const leads = batch.map(r => r.data);
				const ids = batch.map(r => r.id);
				const res = await apiClient.post(
					`/api/lead/batch-upload/${dbKey}`,
					{ leads, batchNumber, totalBatches, uploadSessionId }
				);
				await markLeadsAsUploaded(ids);
				totalUploaded =
					res.data.sessionUploaded ??
					totalUploaded + (res.data.saved ?? 0);
				setUploadProgress(prev => ({
					...prev,
					uploaded: totalUploaded,
				}));
				if (!res.data.skipped && res.data.failedLeads?.length) {
					accumulatedFailed.push(...res.data.failedLeads);
					setFailedLeads([...accumulatedFailed]);
				}
			}

			try {
				const failedRes = await apiClient.get(
					`/api/lead/failed/${dbKey}`,
					{ params: { uploadSessionId } }
				);
				const finalFailed = failedRes.data.data ?? [];
				setFailedLeads(finalFailed);

				if (totalUploaded === 0) {
					showNotification(
						"No leads were saved. Please check failed leads.",
						"error"
					);
				} else if (finalFailed.length > 0) {
					showNotification(
						`${totalUploaded} leads saved, ${finalFailed.length} failed.`,
						"warning"
					);
				} else {
					showNotification(
						`${totalUploaded} leads uploaded successfully.`,
						"success"
					);
				}
			} catch (err) {
				showNotification(
					getErrorMessage(err, "Failed to fetch failed leads"),
					"error"
				);
			}

			setIsUploadComplete(true);
		} catch (err) {
			const message = isAxiosError(err)
				? err.response?.data?.message || "Upload failed"
				: "Upload failed";
			setUploadError(message);
		} finally {
			setIsUploading(false);
		}
	};
	const handleDownloadFailedLeads = () => {
		if (failedLeads.length === 0) return;

		const COLUMN_ORDER = [
			"firstName",
			"middleName",
			"lastName",
			"sourceOfLead",
			"city",
			"class",
			"stream",
			"schoolName",
			"studentMobile",
			"parentMobile",
			"whatsappNumber",
			"contactPerson",
		];

		const cleanedRows = failedLeads.map(row => {
			const data = row.data as Record<string, unknown>;

			const ordered: Record<string, unknown> = {};

			for (const key of COLUMN_ORDER) {
				ordered[key] = data[key] ?? null;
			}

			ordered["Failed Reason"] = row.failedReason;

			return ordered;
		});

		const worker = new Worker(
			new URL("../../workers/downloadWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage({
			rows: cleanedRows,
			fileName: "failed_leads.xlsx",
		});

		worker.onmessage = e => {
			const { buffer, fileName } = e.data;
			const blob = new Blob([buffer], {
				type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = fileName;
			link.click();
			URL.revokeObjectURL(url);
			worker.terminate();
		};
	};

	const handleDone = async () => {
		setIsDone(true);
		setClearingFlag(userId, dbKey);
		const worker = new Worker(
			new URL("../../workers/clearWorker.ts", import.meta.url),
			{ type: "module" }
		);

		worker.postMessage({ userId, campaignId: dbKey });

		worker.onmessage = e => {
			if (e.data.type === "DONE") {
				removeClearingFlag(userId, dbKey);
				console.log("cleared in background via worker");
			}
			worker.terminate();
		};
		setValidLeads([]);
		setInvalidLeads([]);
		setFixedFile(null);
		setActiveStep(0);
		setFailedLeads([]);
		setIsUploadComplete(false);
		onClose();
		onSuccess();
		if (fileInputRef.current) fileInputRef.current.value = "";
		if (fixedFileInputRef.current) fixedFileInputRef.current.value = "";
	};

	const processedLeadCount = Math.min(
		validLeads.length,
		uploadProgress.uploaded + failedLeads.length
	);
	const remainingLeadCount = Math.max(
		validLeads.length - processedLeadCount,
		0
	);
	const progressPercent =
		validLeads.length > 0
			? Math.round((processedLeadCount / validLeads.length) * 100)
			: 0;

	return (
		<Dialog
			open={open}
			maxWidth="sm"
			fullWidth
			onClose={(_event, reason) => {
				if (reason === "backdropClick" || reason === "escapeKeyDown")
					return;
				handleClose();
			}}
		>
			<Box position="absolute" right={8} top={8} zIndex={10}>
				<IconButton size="small" onClick={handleClose}>
					<CloseIcon fontSize="small" />
				</IconButton>
			</Box>

			<DialogContent>
				{isRestoring ? (
					<Stack
						alignItems="center"
						justifyContent="center"
						height={300}
						spacing={2}
					>
						<CircularProgress size={32} />
						<Typography variant="body2" color="text.secondary">
							Loading...
						</Typography>
					</Stack>
				) : (
					<Stack direction="column">
						{/* Mobile stepper — shows above content on mobile only */}
						<Box
							sx={{
								display: { xs: "block", sm: "none" },
								px: 2,
								pt: 2,
							}}
						>
							<Stepper activeStep={activeStep} alternativeLabel>
								{LEAD_UPLOAD_STEPS.map(label => (
									<Step key={label}>
										<StepLabel>{label}</StepLabel>
									</Step>
								))}
							</Stepper>
						</Box>

						<Stack direction="row">
							{/* Desktop sidebar stepper — hidden on mobile */}
							<Box
								width={150}
								flexShrink={0}
								bgcolor="grey.50"
								borderRight="1px solid"
								borderColor="divider"
								px={2}
								py={3}
								sx={{ display: { xs: "none", sm: "block" } }}
							>
								<Typography
									variant="caption"
									color="text.secondary"
								>
									Follow steps to upload your leads
								</Typography>
								<Stepper
									activeStep={activeStep}
									orientation="vertical"
									sx={{ mt: 1, "& .MuiStep-root": { pb: 1 } }}
								>
									{LEAD_UPLOAD_STEPS.map(label => (
										<Step key={label}>
											<StepLabel>{label}</StepLabel>
										</Step>
									))}
								</Stepper>
							</Box>

							{activeStep === 0 && (
								<Stack flex={1} width="100%">
									<DialogTitle sx={{ px: { xs: 2, sm: 3 } }}>
										Upload Leads
									</DialogTitle>

									<Divider />

									<Box px={2.5} py={3}>
										<Stack spacing={4.5}>
											<Box>
												<Stack
													direction="row"
													alignItems="flex-start"
													justifyContent="space-between"
												>
													<Stack spacing={0.5}>
														<Typography
															variant="body2"
															color="text.secondary"
														>
															Download Leads
															Template
														</Typography>
														<Typography
															variant="body2"
															color="text.secondary"
														>
															Use this template to
															format your leads
															file
														</Typography>
													</Stack>
													<Button
														size="small"
														variant="text"
														startIcon={
															<DownloadIcon />
														}
														onClick={
															handleDownloadTemplate
														}
													>
														Download
													</Button>
												</Stack>
											</Box>

											<Box>
												<Stack spacing={2}>
													{isProcessing ? (
														<Stack
															alignItems="center"
															spacing={1}
															py={2}
														>
															<CircularProgress
																size={28}
															/>
															<Typography
																variant="body2"
																color="text.secondary"
															>
																Validating{" "}
																{
																	selectedFile?.name
																}
																...
															</Typography>
														</Stack>
													) : (
														<Button
															fullWidth
															variant="outlined"
															color="primary"
															startIcon={
																<UploadFileIcon />
															}
															onClick={() =>
																fileInputRef.current?.click()
															}
														>
															Choose File
														</Button>
													)}
													<Typography
														variant="body2"
														color="text.secondary"
													>
														Choose a file to import
														leads. Supported
														extensions are (.xls,
														.xlsx)
													</Typography>

													<input
														ref={fileInputRef}
														type="file"
														accept=".xlsx,.xls"
														style={{
															display: "none",
														}}
														onChange={
															handleFileChange
														}
													/>
												</Stack>
											</Box>
										</Stack>
									</Box>
								</Stack>
							)}
							{activeStep === 1 && (
								<Stack flex={1} width="100%">
									<DialogTitle sx={{ px: { xs: 2, sm: 3 } }}>
										Review Leads
									</DialogTitle>

									<Divider />

									<Box px={2.5} py={2}>
										<Stack spacing={1.5}>
											{/* Valid Leads Paper */}
											<Paper
												variant="outlined"
												sx={{
													bgcolor: "#f0fdf4",
													borderColor: "#bbf7d0",
													borderRadius: 1,
													px: 1.5,
													py: 1.5,
												}}
											>
												<Stack
													direction="row"
													alignItems="center"
													justifyContent="space-between"
												>
													<Stack
														direction="row"
														alignItems="center"
														spacing={0.75}
													>
														<CheckCircleOutlineIcon
															color="success"
															fontSize="small"
														/>
														<Typography
															variant="body2"
															fontWeight={600}
															color="success.dark"
															noWrap
														>
															Valid
														</Typography>
														<Typography
															variant="body2"
															fontWeight={700}
															color="success.dark"
														>
															{validLeads.length}
														</Typography>
													</Stack>
													<Button
														size="small"
														variant="text"
														color="success"
														startIcon={
															<DownloadIcon />
														}
														disabled={
															validLeads.length ===
															0
														}
														onClick={() =>
															handleDownload(
																"valid"
															)
														}
													>
														Download
													</Button>
												</Stack>
											</Paper>

											{/* Invalid Leads Paper - same changes */}
											<Paper
												variant="outlined"
												sx={{
													bgcolor: "#fff5f5",
													borderColor: "#fecaca",
													borderRadius: 1,
													px: 1.5,
													py: 1.5,
												}}
											>
												<Stack
													direction="row"
													alignItems="center"
													justifyContent="space-between"
												>
													<Stack
														direction="row"
														alignItems="center"
														spacing={0.75}
													>
														<ErrorOutlineIcon
															color="error"
															fontSize="small"
														/>
														<Typography
															variant="body2"
															fontWeight={600}
															color="error.dark"
															noWrap
														>
															Invalid
														</Typography>
														<Typography
															variant="body2"
															fontWeight={700}
															color="error.dark"
														>
															{
																invalidLeads.length
															}
														</Typography>
													</Stack>
													<Button
														size="small"
														variant="text"
														color="error"
														startIcon={
															<DownloadIcon />
														}
														disabled={
															invalidLeads.length ===
															0
														}
														onClick={() =>
															handleDownload(
																"invalid"
															)
														}
													>
														Download
													</Button>
												</Stack>
											</Paper>

											{invalidLeads.length > 0 && (
												<Box px={2} py={1}>
													<Stack spacing={1}>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															Download invalid
															leads, fix errors &
															re-upload again
														</Typography>
														{isProcessing ? (
															<Stack
																alignItems="center"
																spacing={1}
																py={1}
															>
																<CircularProgress
																	size={24}
																/>
																<Typography
																	variant="caption"
																	color="text.secondary"
																>
																	Processing{" "}
																	{
																		fixedFile?.name
																	}
																	...
																</Typography>
															</Stack>
														) : (
															<Button
																fullWidth
																variant="outlined"
																startIcon={
																	<UploadFileIcon />
																}
																onClick={() =>
																	fixedFileInputRef.current?.click()
																}
															>
																Upload Fixed
																File
															</Button>
														)}
														<input
															ref={
																fixedFileInputRef
															}
															type="file"
															accept=".xlsx,.xls"
															style={{
																display: "none",
															}}
															onChange={
																handleFixedFileChange
															}
														/>
													</Stack>
												</Box>
											)}
										</Stack>
									</Box>

									<DialogActions>
										<Button
											color="inherit"
											variant="outlined"
											disabled={isProcessing}
											onClick={handleClearAll}
											sx={{ whiteSpace: "nowrap" }}
										>
											Clear All
										</Button>
										<Button
											variant="contained"
											disableElevation
											disabled={
												validLeads.length === 0 ||
												isProcessing
											}
											sx={{ whiteSpace: "nowrap" }}
											onClick={async () => {
												setActiveStep(2);
												await handleSaveLeads();
											}}
										>
											{`Save ${validLeads.length} Leads`}
										</Button>
									</DialogActions>
								</Stack>
							)}
							{activeStep === 2 && (
								<Stack flex={1} width="100%">
									<DialogTitle sx={{ px: { xs: 2, sm: 3 } }}>
										Save to Campaign
									</DialogTitle>
									<Divider />

									<Box px={2.5} py={3}>
										<Stack spacing={3}>
											<Stack
												direction="row"
												justifyContent="space-between"
												px={1}
											>
												<Stack
													alignItems="center"
													spacing={0.5}
												>
													<Typography
														variant="h6"
														fontWeight={700}
													>
														{validLeads.length}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														Total
													</Typography>
												</Stack>
												<Stack
													alignItems="center"
													spacing={0.5}
												>
													<Typography
														variant="h6"
														fontWeight={700}
														color="success.main"
													>
														{
															uploadProgress.uploaded
														}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														Saved
													</Typography>
												</Stack>
												<Stack
													alignItems="center"
													spacing={0.5}
												>
													<Typography
														variant="h6"
														fontWeight={700}
														color="warning.main"
													>
														{remainingLeadCount}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														Remaining
													</Typography>
												</Stack>
												<Stack
													alignItems="center"
													spacing={0.5}
												>
													<Typography
														variant="h6"
														fontWeight={700}
														color="error.main"
													>
														{failedLeads.length}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														Failed
													</Typography>
												</Stack>
											</Stack>

											<Stack spacing={0.5}>
												<LinearProgress
													variant={
														isUploading
															? "indeterminate"
															: "determinate"
													}
													value={
														validLeads.length > 0
															? progressPercent
															: 100
													}
													color={
														uploadError
															? "error"
															: "primary"
													}
													sx={{
														borderRadius: 1,
														height: 8,
													}}
												/>
												<Stack
													direction="row"
													justifyContent="space-between"
												>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{isUploading
															? "Uploading..."
															: uploadError
																? "Upload interrupted"
																: isUploadComplete
																	? "Upload complete"
																	: processedLeadCount >
																		  0
																		? "Upload in progress"
																		: "Ready to upload"}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{progressPercent}%
													</Typography>
												</Stack>
											</Stack>

											{uploadError && (
												<Stack spacing={0.5}>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{uploadError}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
													>
														{
															uploadProgress.uploaded
														}{" "}
														leads already saved.
														Click Resume to
														continue.
													</Typography>
												</Stack>
											)}

											{failedLeads.length > 0 && (
												<Paper
													variant="outlined"
													sx={{
														px: 2,
														py: 1.5,
													}}
												>
													<Stack
														direction="row"
														alignItems="center"
														justifyContent="space-between"
													>
														<Stack
															direction="row"
															alignItems="center"
															spacing={1}
														>
															<ErrorOutlineIcon
																color="error"
																fontSize="small"
															/>
															<Typography
																variant="body2"
																fontWeight={600}
																color="error.dark"
															>
																Failed Leads
															</Typography>
															<Typography
																variant="body2"
																fontWeight={700}
																color="error.dark"
															>
																{
																	failedLeads.length
																}
															</Typography>
														</Stack>
														<Button
															size="small"
															variant="text"
															color="error"
															startIcon={
																<DownloadIcon />
															}
															onClick={
																handleDownloadFailedLeads
															}
															disabled={
																isUploading
															}
														>
															Download
														</Button>
													</Stack>
												</Paper>
											)}
										</Stack>
									</Box>

									<Divider />

									<DialogActions sx={{ px: 2.5, py: 1.5 }}>
										<Button
											fullWidth
											variant="contained"
											disableElevation
											disabled={isUploading || isDone}
											color={
												isUploadComplete
													? "success"
													: "primary"
											}
											onClick={
												isUploadComplete
													? handleDone
													: handleSaveLeads
											}
										>
											{isUploading ? (
												<Stack
													direction="row"
													alignItems="center"
													spacing={1}
												>
													<CircularProgress
														size={16}
														color="inherit"
													/>
													<span>Uploading...</span>
												</Stack>
											) : isDone ? (
												<Stack
													direction="row"
													alignItems="center"
													spacing={1}
												>
													<CircularProgress
														size={16}
														color="inherit"
													/>
													<span>Please wait...</span>
												</Stack>
											) : isUploadComplete ? (
												"Done"
											) : (
												"Resume Upload"
											)}
										</Button>
									</DialogActions>
								</Stack>
							)}
						</Stack>
					</Stack>
				)}
			</DialogContent>
		</Dialog>
	);
}
