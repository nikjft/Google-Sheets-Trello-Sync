/**
 * SheetService.js
 * Spreadsheet interactions and data mapping.
 */

const SheetService = (function () {
	function getSheet() {
		return SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
	}

	return {
		ensureHeaders() {
			const sheet = getSheet();
			const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
			const missingHeaders = CONFIG.REQUIRED_HEADERS.filter(h => !headers.map(val => val.toLowerCase()).includes(h));

			if (missingHeaders.length === 0) return;

			const lastColumn = headers.findIndex(h => h === "") !== -1
				? headers.findIndex(h => h === "") + 1
				: headers.length + 1;

			missingHeaders.forEach((header, index) => {
				sheet.getRange(1, lastColumn + index).setValue(header);
			});
		},

		getHeaderMap() {
			const sheet = getSheet();
			const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
			return headers.reduce((map, header, index) => {
				if (header) map[header.toLowerCase()] = index + 1; // 1-based column index
				return map;
			}, {});
		},

		getData() {
			const sheet = getSheet();
			return sheet.getDataRange().getValues();
		},

		updateCell(row, column, value) {
			const sheet = getSheet();
			sheet.getRange(row, column).setValue(value);
		},

		updateRow(row, updates, headerMap) {
			const sheet = getSheet();
			Object.keys(updates).forEach(field => {
				const col = headerMap[field.toLowerCase()];
				if (col) {
					sheet.getRange(row, col).setValue(updates[field]);
				}
			});
		},

		appendRow(row) {
			const sheet = getSheet();
			sheet.appendRow(row);
		}
	};
})();
