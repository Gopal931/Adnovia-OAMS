import * as XLSX from "xlsx";

self.onmessage = (e: MessageEvent) => {
	const { rows, fileName } = e.data;

	const worksheet = XLSX.utils.json_to_sheet(rows);
	const columnKeys = Object.keys(rows[0] || {});

	worksheet["!cols"] = columnKeys.map(key => {
		const maxLength = Math.max(
			key.length,
			...rows.map((row: Record<string, unknown>) => {
				const val = row[key];
				if (!val) return 0;
				return String(val).length;
			})
		);
		return { wch: maxLength + 4 };
	});

	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");

	const buffer = XLSX.write(workbook, {
		bookType: "xlsx",
		type: "array",
	});

	self.postMessage({ buffer, fileName });
};
