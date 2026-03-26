const DB_NAME = "leadDB";
const STORE_NAME = "leads";
const DB_VERSION = 1;

let dbInstance: IDBDatabase | null = null;

type LeadRecord = {
	id: string;
	campaignId: string;
	data: Record<string, unknown>;
	type: "valid" | "invalid";
	status: "pending" | "uploaded" | "failed";
	batchNumber: number;
	createdAt: number;
};

export const openDB = (): Promise<IDBDatabase> => {
	if (dbInstance) return Promise.resolve(dbInstance);

	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);

		request.onupgradeneeded = event => {
			const db = request.result;
			if (event.oldVersion < 1) {
				if (!db.objectStoreNames.contains(STORE_NAME)) {
					const store = db.createObjectStore(STORE_NAME, {
						keyPath: "id",
					});
					store.createIndex("campaignId", "campaignId", {
						unique: false,
					});
					store.createIndex("type", "type", { unique: false });
					store.createIndex("status", "status", { unique: false });
				}
			}
		};

		request.onsuccess = () => {
			dbInstance = request.result;
			dbInstance.onclose = () => {
				dbInstance = null;
			};
			resolve(dbInstance);
		};

		request.onerror = () => reject(request.error);
	});
};

export const saveLeads = async (
	leads: (Record<string, unknown> & { id: string })[],
	campaignId: string,
	type: "valid" | "invalid",
	batchNumber: number = 0
) => {
	const db = await openDB();
	return new Promise<void>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);
		leads.forEach(lead => {
			store.put({
				id: `${campaignId}-${lead.id}`,
				campaignId,
				data: lead,
				type,
				status: "pending",
				batchNumber,
				createdAt: Date.now(),
			});
		});
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
};

export const getLeadsByCampaign = async (campaignId: string) => {
	const db = await openDB();

	return new Promise<LeadRecord[]>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readonly");
		const store = tx.objectStore(STORE_NAME);
		const index = store.index("campaignId");

		const request = index.getAll(campaignId);

		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
};

export const markLeadsAsUploaded = async (ids: string[]) => {
	const db = await openDB();

	return new Promise<void>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);

		ids.forEach(id => {
			const req = store.get(id);
			req.onerror = () => reject(req.error);

			req.onsuccess = () => {
				const data = req.result;
				if (data) {
					data.status = "uploaded";
					const putReq = store.put(data);
					putReq.onerror = () => reject(putReq.error);
				}
			};
		});

		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
};

export const clearCampaignLeads = async (campaignId: string) => {
	const db = await openDB();

	return new Promise<void>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);
		const index = store.index("campaignId");

		const request = index.openCursor(IDBKeyRange.only(campaignId));

		request.onsuccess = (event: Event) => {
			const cursor = (
				event.target as IDBRequest<IDBCursorWithValue | null>
			).result;
			if (cursor) {
				cursor.delete();
				cursor.continue();
			}
		};

		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
};

export const clearInvalidLeads = async (campaignId: string) => {
	const db = await openDB();

	return new Promise<void>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);
		const index = store.index("campaignId");

		const request = index.openCursor(IDBKeyRange.only(campaignId));

		request.onsuccess = (event: Event) => {
			const cursor = (
				event.target as IDBRequest<IDBCursorWithValue | null>
			).result;
			if (cursor) {
				if (cursor.value.type === "invalid") {
					cursor.delete();
				}
				cursor.continue();
			}
		};

		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
};

export const getPendingBatches = async (campaignId: string) => {
	const db = await openDB();
	return new Promise<Map<number, LeadRecord[]>>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readonly");
		const store = tx.objectStore(STORE_NAME);
		const index = store.index("campaignId");
		const request = index.getAll(campaignId);

		request.onsuccess = () => {
			const pending = request.result.filter(
				r => r.type === "valid" && r.status === "pending"
			);
			const batches = new Map<number, LeadRecord[]>();
			pending.forEach(record => {
				const bn = record.batchNumber ?? 0;
				if (!batches.has(bn)) batches.set(bn, []);
				batches.get(bn)!.push(record);
			});
			resolve(batches);
		};
		request.onerror = () => reject(request.error);
	});
};
