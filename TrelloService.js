/**
 * TrelloService.js
 * Low-level API wrappers and caching logic.
 */

const TrelloService = (function () {
	const cache = {
		boards: {},
		lists: {},
		members: {},
		boardMembers: {}
	};

	function getBaseUrl() {
		return `https://api.trello.com/1`;
	}

	function getAuthParams() {
		return `key=${CONFIG.TRELLO_API_KEY}&token=${CONFIG.TRELLO_API_TOKEN}`;
	}

	function fetchJson(endpoint, options = {}) {
		const url = `${getBaseUrl()}${endpoint}${endpoint.includes('?') ? '&' : '?'}${getAuthParams()}`;
		const response = UrlFetchApp.fetch(url, options);
		return JSON.parse(response.getContentText());
	}

	return {
		// --- Boards ---
		getBoardByName(name) {
			if (cache.boards[name]) return cache.boards[name];
			const boards = fetchJson('/members/me/boards');
			const board = boards.find(b => b.name === name);
			if (board) cache.boards[name] = board;
			return board;
		},

		getBoardById(id) {
			const board = fetchJson(`/boards/${id}`);
			return board;
		},

		// --- Lists ---
		getLists(boardId) {
			if (cache.lists[boardId]) return cache.lists[boardId];
			const lists = fetchJson(`/boards/${boardId}/lists?filter=all`);
			cache.lists[boardId] = lists;
			return lists;
		},

		getListId(boardId, listName) {
			const lists = this.getLists(boardId);
			const list = lists.find(l => l.name === listName);
			return list ? list.id : null;
		},

		isListArchived(boardId, listId) {
			const lists = this.getLists(boardId);
			const list = lists.find(l => l.id === listId);
			return list ? list.closed : false;
		},

		// --- Cards ---
		getCards(boardId, filter = 'open') {
			return fetchJson(`/boards/${boardId}/cards?filter=${filter}`);
		},

		getCard(cardId) {
			return fetchJson(`/cards/${cardId}`);
		},

		createCard(payload) {
			return fetchJson('/cards', {
				method: 'post',
				contentType: 'application/json',
				payload: JSON.stringify(payload)
			});
		},

		updateCard(cardId, payload) {
			return fetchJson(`/cards/${cardId}`, {
				method: 'put',
				contentType: 'application/json',
				payload: JSON.stringify(payload)
			});
		},

		// --- Members ---
		getBoardMembers(boardId) {
			if (cache.boardMembers[boardId]) return cache.boardMembers[boardId];
			const members = fetchJson(`/boards/${boardId}/members`);
			cache.boardMembers[boardId] = members;
			return members;
		},

		getMemberByEmail(email) {
			// Trello API doesn't directly support searching by email for privacy reasons 
			// unless you are an admin fetching board members or organization members.
			// However, the requirement is "identified by email". 
			// We can search for the member or check existing board members.
			const search = fetchJson(`/search/members?query=${encodeURIComponent(email)}&limit=1`);
			return search.length > 0 ? search[0] : null;
		},

		addMemberToBoard(boardId, email) {
			return fetchJson(`/boards/${boardId}/members`, {
				method: 'put',
				contentType: 'application/json',
				payload: JSON.stringify({ email: email, type: 'normal' })
			});
		},

		// --- Checklists ---
		getChecklists(cardId) {
			return fetchJson(`/cards/${cardId}/checklists`);
		},

		createChecklist(cardId, name) {
			return fetchJson('/checklists', {
				method: 'post',
				contentType: 'application/json',
				payload: JSON.stringify({ idCard: cardId, name: name })
			});
		},

		addCheckItem(checklistId, name) {
			return fetchJson(`/checklists/${checklistId}/checkItems`, {
				method: 'post',
				contentType: 'application/json',
				payload: JSON.stringify({ name: name })
			});
		},

		// --- Labels ---
		getBoardLabels(boardId) {
			return fetchJson(`/boards/${boardId}/labels`);
		},

		createLabel(boardId, name, color = null) {
			return fetchJson('/labels', {
				method: 'post',
				contentType: 'application/json',
				payload: JSON.stringify({ name: name, color: color, idBoard: boardId })
			});
		}
	};
})();
