// import { useEffect, useRef, useState } from "react";
// import { useParams, useNavigate } from "react-router-dom";
// import {
// 	Box,
// 	Button,
// 	Stack,
// 	Typography,
// 	useMediaQuery,
// 	useTheme,
// } from "@mui/material";

// import apiClient from "../config/axios";
// import type { Campaign } from "../types";
// import FullScreenLoader from "../component/FullScreenLoader";
// import { useNotification } from "../contexts/NotificationContext";
// import { getLeadsByCampaign } from "../utils/db";
// import { useAuth } from "../contexts/AuthContext";
// import { removeClearingFlag, isClearingPending } from "../utils/uploadCleanup";
// import { getAccess } from "../layout/accessRules";
// import { getErrorMessage } from "../component/common/index";
// import AdminCampaignDetails from "../component/campaignDetails/AdminCampaginDetails";
// import CallerCampaignDetails from "../component/campaignDetails/CallerCampaginDetails";

// function CampaignDetails() {
// 	const { id } = useParams<{ id: string }>();
// 	const navigate = useNavigate();
// 	const { showNotification } = useNotification();
// 	const { user } = useAuth();
// 	const userId = user?._id ?? "";
// 	const access = getAccess(user!);

// 	const theme = useTheme();
// 	const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

// 	const [campaign, setCampaign] = useState<Campaign | null>(null);
// 	const [campaignLoading, setCampaignLoading] = useState(true);
// 	const [totalLeads, setTotalLeads] = useState(0);
// 	const [uploadModalOpen, setUploadModalOpen] = useState(false);
// 	const [hasPendingUpload, setHasPendingUpload] = useState<boolean | null>(
// 		null
// 	);
// 	const [editCallersOpen, setEditCallersOpen] = useState(false);
// 	const [allCallers, setAllCallers] = useState<
// 		{ _id: string; firstName?: string; lastName?: string; email?: string }[]
// 	>([]);
// 	const [selectedCallerIds, setSelectedCallerIds] = useState<string[]>([]);
// 	const [callerSearchTerm, setCallerSearchTerm] = useState("");
// 	const [loadingCallers, setLoadingCallers] = useState(false);
// 	const [bootcameDate, setSetBootCampDate] = useState(null);
// 	const [savingCallers, setSavingCallers] = useState(false);
// 	const assignedCallerIdsRef = useRef<string[]>([]);

// 	useEffect(() => {
// 		if (!id || !userId) return;
// 		if (!isClearingPending(userId, id)) return;

// 		const worker = new Worker(
// 			new URL("../workers/clearWorker.ts", import.meta.url),
// 			{ type: "module" }
// 		);

// 		worker.postMessage({ userId, campaignId: id });

// 		worker.onmessage = e => {
// 			if (e.data.type === "DONE") {
// 				removeClearingFlag(userId, id);
// 			}
// 			worker.terminate();
// 		};
// 	}, [id, userId]);

// 	useEffect(() => {
// 		if (!id) return;
// 		const fetchCampaign = async () => {
// 			setCampaignLoading(true);
// 			try {
// 				const res = await apiClient.get(`/api/campaigns/${id}`);
// 				setCampaign(res.data.data);
// 				// console.log(res.data.data.bootcampCampaignMetaData.dateOfCertification)
// 				if (res.data.data.campaignType == "Bootcamp") {
// 					setSetBootCampDate(
// 						res.data.data.bootcampCampaignMetaData
// 							.dateOfCertification
// 					);
// 				}
// 				if (access.isAdmin) {
// 					setTotalLeads(res.data.data?.leadCount ?? 0);
// 				} else {
// 					setTotalLeads(res.data.data?.assignedLeadCount ?? 0);
// 				}
// 			} catch (error) {
// 				showNotification(getErrorMessage(error), "error");
// 			} finally {
// 				setCampaignLoading(false);
// 			}
// 		};
// 		fetchCampaign();
// 	}, [id]);

// 	useEffect(() => {
// 		if (!id) return;
// 		const checkPending = async () => {
// 			if (isClearingPending(userId, id)) {
// 				setHasPendingUpload(false);
// 				return;
// 			}
// 			const records = await getLeadsByCampaign(userId, id);
// 			const hasPending = records.some(
// 				r => r.type === "valid" && r.status === "pending"
// 			);
// 			if (hasPending) {
// 				setHasPendingUpload(true);
// 				return;
// 			}
// 			setHasPendingUpload(false);
// 		};
// 		checkPending();
// 	}, [id]);

// 	useEffect(() => {
// 		if (!editCallersOpen) return;

// 		const fetchCallers = async () => {
// 			setLoadingCallers(true);
// 			try {
// 				const res = await apiClient.get("/api/users/get-users", {
// 					params: { page: 1, limit: 50, search: callerSearchTerm },
// 				});

// 				const activeCallers = (res.data.data ?? []).filter(
// 					(u: { role: number; status: number }) =>
// 						u.role === 2 && u.status === 1
// 				);

// 				setAllCallers(prev => {
// 					const selectedCallers = prev.filter(c =>
// 						assignedCallerIdsRef.current.includes(c._id)
// 					);
// 					return [...selectedCallers, ...activeCallers].filter(
// 						(c, i, arr) => arr.findIndex(x => x._id === c._id) === i
// 					);
// 				});
// 			} catch {
// 				showNotification("Failed to load callers", "error");
// 			} finally {
// 				setLoadingCallers(false);
// 			}
// 		};

// 		const t = setTimeout(fetchCallers, 300);
// 		return () => clearTimeout(t);
// 	}, [editCallersOpen, callerSearchTerm]);

// 	const handleUploadSuccess = async () => {
// 		setUploadModalOpen(false);
// 		try {
// 			const res = await apiClient.get(`/api/campaigns/${id}`);
// 			setCampaign(res.data.data);
// 			setTotalLeads(res.data.data?.leadCount ?? 0);
// 		} catch {
// 			showNotification("Failed to get leadCount", "error");
// 		}
// 		if (isClearingPending(userId, id!)) {
// 			setHasPendingUpload(false);
// 			return;
// 		}
// 		try {
// 			const records = await getLeadsByCampaign(userId, id!);
// 			const hasPending = records.some(
// 				r => r.type === "valid" && r.status === "pending"
// 			);
// 			if (hasPending) {
// 				setHasPendingUpload(true);
// 				return;
// 			}
// 			setHasPendingUpload(false);
// 		} catch {
// 			setHasPendingUpload(false);
// 		}
// 	};

// 	const handleSaveCallers = async () => {
// 		setSavingCallers(true);
// 		try {
// 			await apiClient.patch(`/api/campaigns/${id}/callers`, {
// 				assignedToCaller: selectedCallerIds,
// 			});
// 			showNotification("Callers updated successfully", "success");
// 			const res = await apiClient.get(`/api/campaigns/${id}`);
// 			setCampaign(res.data.data);
// 			assignedCallerIdsRef.current = [];
// 			setEditCallersOpen(false);
// 		} catch (error) {
// 			showNotification(getErrorMessage(error), "error");
// 		} finally {
// 			setSavingCallers(false);
// 		}
// 	};

// 	const handleOpenEditCallers = async () => {
// 		setEditCallersOpen(true);
// 		setLoadingCallers(true);
// 		try {
// 			const res = await apiClient.get(`/api/campaigns/${id}/callers`, {
// 				params: { all: "true" },
// 			});
// 			const fetchedCallers = res.data.data ?? [];
// 			const ids = fetchedCallers.map((c: { _id: string }) => c._id);

// 			setAllCallers(fetchedCallers);
// 			setSelectedCallerIds(ids);
// 			assignedCallerIdsRef.current = ids;
// 		} catch {
// 			showNotification("Failed to load callers", "error");
// 		} finally {
// 			setLoadingCallers(false);
// 		}
// 	};

// 	if (campaignLoading) return <FullScreenLoader />;

// 	if (!campaign) {
// 		return (
// 			<Stack
// 				height="80vh"
// 				alignItems="center"
// 				justifyContent="center"
// 				spacing={2}
// 			>
// 				<Typography variant="h5" fontWeight={600}>
// 					Record not found
// 				</Typography>
// 				<Button
// 					variant="contained"
// 					onClick={() => navigate("/campaigns")}
// 				>
// 					Back to Campaigns
// 				</Button>
// 			</Stack>
// 		);
// 	}
// 	const uploadLoading = hasPendingUpload === null;
// 	const uploadLabel = uploadLoading
// 		? "Loading..."
// 		: hasPendingUpload
// 			? "Continue Upload"
// 			: "Add Leads";
// 	const uploadColor: "primary" | "warning" = hasPendingUpload
// 		? "warning"
// 		: "primary";

// 	return (
// 		<Box width="100%" pb={4}>
// 			{access.isAdmin ? (
// 				<AdminCampaignDetails
// 					id={id!}
// 					navigate={navigate}
// 					handleOpenEditCallers={handleOpenEditCallers}
// 					setUploadModalOpen={setUploadModalOpen}
// 					uploadModalOpen={uploadModalOpen}
// 					uploadColor={uploadColor}
// 					uploadLabel={uploadLabel}
// 					uploadLoading={uploadLoading}
// 					handleUploadSuccess={handleUploadSuccess}
// 					isMobile={isMobile}
// 					editCallersOpen={editCallersOpen}
// 					setEditCallersOpen={setEditCallersOpen}
// 					allCallers={allCallers}
// 					loadingCallers={loadingCallers}
// 					callerSearchTerm={callerSearchTerm}
// 					setCallerSearchTerm={setCallerSearchTerm}
// 					selectedCallerIds={selectedCallerIds}
// 					setSelectedCallerIds={setSelectedCallerIds}
// 					savingCallers={savingCallers}
// 					handleSaveCallers={handleSaveCallers}
// 				/>
// 			) : (
// 				<CallerCampaignDetails
// 					id={id!}
// 					navigate={navigate}
// 				/>
// 			)}
// 		</Box>
// 	);
// }

// export default CampaignDetails;

























import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
	Box,
	Button,
	Stack,
	Typography,
	useMediaQuery,
	useTheme,
} from "@mui/material";

import apiClient from "../config/axios";
import type { Campaign } from "../types";
import FullScreenLoader from "../component/FullScreenLoader";
import { useNotification } from "../contexts/NotificationContext";
import { getLeadsByCampaign } from "../utils/db";
import { useAuth } from "../contexts/AuthContext";
import { removeClearingFlag, isClearingPending } from "../utils/uploadCleanup";
import { getAccess } from "../layout/accessRules";
import { getErrorMessage } from "../component/common/index";
import AdminCampaignDetails from "../component/campaignDetails/AdminCampaginDetails";
import CallerCampaignDetails from "../component/campaignDetails/CallerCampaginDetails";

function CampaignDetails() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { showNotification } = useNotification();
	const { user } = useAuth();
	const userId = user?._id ?? "";
	const access = getAccess(user!);

	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

	const [stats, setStats] = useState<any | null>(null);           // ← single source of truth
	const [campaignLoading, setCampaignLoading] = useState(true);
	// const [totalLeads, setTotalLeads] = useState(0);
	const [uploadModalOpen, setUploadModalOpen] = useState(false);
	const [hasPendingUpload, setHasPendingUpload] = useState<boolean | null>(null);
	const [editCallersOpen, setEditCallersOpen] = useState(false);
	const [allCallers, setAllCallers] = useState<
		{ _id: string; firstName?: string; lastName?: string; email?: string }[]
	>([]);
	const [selectedCallerIds, setSelectedCallerIds] = useState<string[]>([]);
	const [callerSearchTerm, setCallerSearchTerm] = useState("");
	const [loadingCallers, setLoadingCallers] = useState(false);
	const [savingCallers, setSavingCallers] = useState(false);
	const assignedCallerIdsRef = useRef<string[]>([]);

	const fetchStats = async () => {
		if (!id) return;
		try {
			const res = await apiClient.get(`/api/campaigns/${id}/stats`);
			const data = res.data.data;
			setStats(data);
		} catch (error) {
			showNotification(getErrorMessage(error), "error");
		}
	};

	useEffect(() => {
		if (!id || !userId) return;
		if (!isClearingPending(userId, id)) return;

		const worker = new Worker(
			new URL("../workers/clearWorker.ts", import.meta.url),
			{ type: "module" }
		);
		worker.postMessage({ userId, campaignId: id });
		worker.onmessage = e => {
			if (e.data.type === "DONE") removeClearingFlag(userId, id);
			worker.terminate();
		};
	}, [id, userId]);

	useEffect(() => {
		if (!id) return;
		setCampaignLoading(true);
		fetchStats().finally(() => setCampaignLoading(false));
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
			setHasPendingUpload(hasPending);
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
		await fetchStats(); 
		if (isClearingPending(userId, id!)) {
			setHasPendingUpload(false);
			return;
		}
		try {
			const records = await getLeadsByCampaign(userId, id!);
			const hasPending = records.some(
				r => r.type === "valid" && r.status === "pending"
			);
			setHasPendingUpload(hasPending);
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
			await fetchStats();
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

	if (!stats?.campaign) {
		return (
			<Stack height="80vh" alignItems="center" justifyContent="center" spacing={2}>
				<Typography variant="h5" fontWeight={600}>
					Record not found
				</Typography>
				<Button variant="contained" onClick={() => navigate("/campaigns")}>
					Back to Campaigns
				</Button>
			</Stack>
		);
	}

	const uploadLoading = hasPendingUpload === null;
	const uploadLabel = uploadLoading
		? "Loading..."
		: hasPendingUpload
			? "Continue Upload"
			: "Add Leads";
	const uploadColor: "primary" | "warning" = hasPendingUpload ? "warning" : "primary";

	return (
		<Box width="100%" pb={4}>
			{access.isAdmin ? (
				<AdminCampaignDetails
					id={id!}
					navigate={navigate}
					stats={stats}                           
					handleOpenEditCallers={handleOpenEditCallers}
					setUploadModalOpen={setUploadModalOpen}
					uploadModalOpen={uploadModalOpen}
					uploadColor={uploadColor}
					uploadLabel={uploadLabel}
					uploadLoading={uploadLoading}
					handleUploadSuccess={handleUploadSuccess}
					isMobile={isMobile}
					editCallersOpen={editCallersOpen}
					setEditCallersOpen={setEditCallersOpen}
					allCallers={allCallers}
					loadingCallers={loadingCallers}
					callerSearchTerm={callerSearchTerm}
					setCallerSearchTerm={setCallerSearchTerm}
					selectedCallerIds={selectedCallerIds}
					setSelectedCallerIds={setSelectedCallerIds}
					savingCallers={savingCallers}
					handleSaveCallers={handleSaveCallers}
				/>
			) : (
				<CallerCampaignDetails
					id={id!}
					navigate={navigate}
					stats={stats}                           
				/>
			)}
		</Box>
	);
}

export default CampaignDetails;
