const DB_NAME = "leadDB";
const DB_VERSION = 2;
const STORE_NAME = "leads";

self.onmessage = (e: MessageEvent) => {
	const { userId, campaignId } = e.data;

	if (!userId || !campaignId) {
		self.postMessage({ type: "ERROR" });
		return;
	}

	const key = `${userId}-${campaignId}`;
	const openRequest = indexedDB.open(DB_NAME, DB_VERSION);

	openRequest.onsuccess = () => {
		const db = openRequest.result;
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);
		const index = store.index("userCampaignKey");
		const cursorReq = index.openCursor(IDBKeyRange.only(key));

		cursorReq.onsuccess = (event: Event) => {
			const cursor = (
				event.target as IDBRequest<IDBCursorWithValue | null>
			).result;
			if (cursor) {
				const deleteReq = cursor.delete();
				deleteReq.onerror = () => {
					self.postMessage({ type: "ERROR" });
				};
				cursor.continue();
			}
		};

		cursorReq.onerror = () => {
			self.postMessage({ type: "ERROR" });
			db.close();
		};

		tx.oncomplete = () => {
			self.postMessage({ type: "DONE" });
			db.close();
		};

		tx.onerror = () => {
			self.postMessage({ type: "ERROR" });
			db.close();
		};
	};

	openRequest.onerror = () => {
		self.postMessage({ type: "ERROR" });
	};
};
