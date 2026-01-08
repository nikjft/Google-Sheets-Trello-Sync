/**
 * SyncEngine.js
 * High-level orchestration for Pull, Push, and Gather operations.
 */

const SyncEngine = (function () {

	function getHelperData(boardId) {
		const lists = TrelloService.getLists(boardId);
		const members = TrelloService.getBoardMembers(boardId);
		return { lists, members };
	}

	function resolveMemberEmail(email, boardId) {
		if (!email) return '';
		const boardMembers = TrelloService.getBoardMembers(boardId);
		let member = boardMembers.find(m => m.username === email || (m.fullName && m.fullName.toLowerCase() === email.toLowerCase()));

		if (!member) {
			member = TrelloService.getMemberByEmail(email);
			if (member) {
				TrelloService.addMemberToBoard(boardId, email);
			}
		}
		return member ? member.id : null;
	}

	return {
		gatherBoardCards() {
			SheetService.ensureHeaders();
			const ui = SpreadsheetApp.getUi();
			const rows = SheetService.getData();
			const headerMap = SheetService.getHeaderMap();

			const firstBoardName = rows[1]?.[headerMap["board"] - 1] || '';
			const response = ui.prompt('Gather Card IDs', `Enter Trello board name (default: ${firstBoardName}):`, ui.ButtonSet.OK_CANCEL);
			if (response.getSelectedButton() !== ui.Button.OK) return;

			const boardName = response.getResponseText().trim() || firstBoardName;
			const board = TrelloService.getBoardByName(boardName);
			if (!board) {
				ui.alert('Error', `Board "${boardName}" not found.`, ui.ButtonSet.OK);
				return;
			}

			const activeCards = TrelloService.getCards(board.id, 'open');
			const existingIds = rows.slice(1).map(r => r[headerMap["id"] - 1]);

			let addedCount = 0;
			activeCards.forEach(card => {
				if (!existingIds.includes(card.id)) {
					const newRow = new Array(Object.keys(headerMap).length).fill('');
					newRow[headerMap["id"] - 1] = card.id;
					newRow[headerMap["board"] - 1] = boardName;
					SheetService.appendRow(newRow);
					addedCount++;
				}
			});

			this.pullUpdatesFromTrello();
		},

		pullUpdatesFromTrello() {
			SheetService.ensureHeaders();
			const rows = SheetService.getData();
			const headerMap = SheetService.getHeaderMap();

			rows.slice(1).forEach((row, i) => {
				const rowIndex = i + 2;
				let id = row[headerMap["id"] - 1];
				const shorturl = row[headerMap["shorturl"] - 1];
				const name = row[headerMap["name"] - 1];

				if (!id && shorturl) id = RelationshipService.findCard(shorturl)?.id;
				if (!id && name) id = RelationshipService.findCard(name)?.id; // Less reliable

				if (!id) return;

				try {
					const card = TrelloService.getCard(id);
					const board = TrelloService.getBoardById(card.idBoard);

					// Skip if card or list is archived
					const isListArchived = TrelloService.isListArchived(card.idBoard, card.idList);
					if (card.closed || isListArchived) {
						SheetService.updateCell(rowIndex, headerMap["syncresult"], CONFIG.SYNC_STATUS.ARCHIVED);
						return;
					}

					const lists = TrelloService.getLists(card.idBoard);
					const list = lists.find(l => l.id === card.idList);
					const boardMembers = TrelloService.getBoardMembers(card.idBoard);
					const memberUsernames = card.idMembers.map(mid => {
						const m = boardMembers.find(bm => bm.id === mid);
						return m ? m.username : mid;
					});

					const updates = {
						name: card.name,
						board: board.name,
						list: list ? list.name : 'Unknown',
						members: memberUsernames.join(', '),
						start: card.start ? new Date(card.start) : '',
						due: card.due ? new Date(card.due) : '',
						description: card.desc || '',
						labels: card.labels.map(l => l.name).join(', '),
						shorturl: card.shortUrl,
						lastupdated: card.dateLastActivity,
						complete: card.dueComplete ? 'Yes' : 'No',
						archived: card.closed ? 'Yes' : 'No',
						syncresult: CONFIG.SYNC_STATUS.UPDATED_SHEET,
						lastsynced: new Date()
					};

					SheetService.updateRow(rowIndex, updates, headerMap);
				} catch (e) {
					SheetService.updateCell(rowIndex, headerMap["syncresult"], CONFIG.SYNC_STATUS.ERROR + e.message);
				}
			});
		},

		sendUpdatesToTrello() {
			SheetService.ensureHeaders();
			const rows = SheetService.getData();
			const headerMap = SheetService.getHeaderMap();
			const now = new Date();

			rows.slice(1).forEach((row, i) => {
				const rowIndex = i + 2;
				const id = row[headerMap["id"] - 1];
				const name = row[headerMap["name"] - 1];
				const boardName = row[headerMap["board"] - 1];
				const listName = row[headerMap["list"] - 1];
				const members = row[headerMap["members"] - 1];
				const start = row[headerMap["start"] - 1];
				const due = row[headerMap["due"] - 1];
				const description = row[headerMap["description"] - 1];
				const labels = row[headerMap["labels"] - 1];
				const complete = row[headerMap["complete"] - 1];
				const archived = row[headerMap["archived"] - 1];
				const parents = row[headerMap["parents"] - 1];
				const children = row[headerMap["children"] - 1];

				if (!boardName) return;

				try {
					const board = TrelloService.getBoardByName(boardName);
					if (!board) throw new Error(`Board "${boardName}" not found.`);

					const listId = TrelloService.getListId(board.id, listName);
					if (!listId) {
						SheetService.updateCell(rowIndex, headerMap["list"], CONFIG.SYNC_STATUS.INVALID_LIST);
						return;
					}

					// Check if list is archived
					if (TrelloService.isListArchived(board.id, listId)) {
						SheetService.updateCell(rowIndex, headerMap["syncresult"], CONFIG.SYNC_STATUS.ARCHIVED);
						return;
					}

					const labelIds = (labels || '').split(',').map(l => l.trim()).filter(l => l).map(lName => {
						const existing = TrelloService.getBoardLabels(board.id).find(l => l.name === lName);
						return existing ? existing.id : TrelloService.createLabel(board.id, lName).id;
					});

					const memberIds = (members || '').split(',').map(m => m.trim()).filter(m => m).map(email => resolveMemberEmail(email, board.id)).filter(id => id);

					const payload = {
						name: name,
						idList: listId,
						desc: description || '',
						start: start ? new Date(start).toISOString() : null,
						due: due ? new Date(due).toISOString() : null,
						dueComplete: (complete || '').toLowerCase() === 'yes',
						closed: (archived || '').toLowerCase() === 'yes',
						idLabels: labelIds.join(','),
						idMembers: memberIds.join(',')
					};

					let card;
					if (id) {
						card = TrelloService.updateCard(id, payload);
					} else {
						card = TrelloService.createCard(payload);
						SheetService.updateCell(rowIndex, headerMap["id"], card.id);
						SheetService.updateCell(rowIndex, headerMap["shorturl"], card.shortUrl);
					}

					// Establish relationships
					if (parents) {
						parents.split(',').forEach(p => RelationshipService.establish(card.id, p.trim()));
						SheetService.updateCell(rowIndex, headerMap["parents"], ''); // Clear field
					}
					if (children) {
						children.split(',').forEach(c => RelationshipService.establish(card.id, c.trim()));
						SheetService.updateCell(rowIndex, headerMap["children"], ''); // Clear field
					}

					SheetService.updateRow(rowIndex, {
						syncresult: CONFIG.SYNC_STATUS.UPDATED_TRELLO,
						lastupdated: now,
						lastsynced: now
					}, headerMap);

				} catch (e) {
					SheetService.updateCell(rowIndex, headerMap["syncresult"], CONFIG.SYNC_STATUS.ERROR + e.message);
				}
			});
		}
	};
})();
