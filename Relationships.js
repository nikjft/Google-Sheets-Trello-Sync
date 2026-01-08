/**
 * Relationships.js
 * Specialized logic for parent/child relationship management via checklists.
 */

const RelationshipService = (function () {

	function getOrCreateChecklist(cardId, name) {
		const checklists = TrelloService.getChecklists(cardId);
		let checklist = checklists.find(c => c.name.toLowerCase() === name.toLowerCase());
		if (!checklist) {
			checklist = TrelloService.createChecklist(cardId, name);
		}
		return checklist;
	}

	function addIfMissing(checklist, itemName) {
		const exists = checklist.checkItems && checklist.checkItems.some(item => item.name === itemName);
		if (!exists) {
			TrelloService.addCheckItem(checklist.id, itemName);
		}
	}

	return {
		/**
		 * Establishes a 2-way relationship between a parent and a child.
		 */
		establish(cardId, parentIdentifier) {
			if (!parentIdentifier) return;

			// Identify the parent card
			let parentCard = this.findCard(parentIdentifier);
			if (!parentCard) {
				Logger.log(`RelationshipService: Could not find parent card for ${parentIdentifier}`);
				return;
			}

			const card = TrelloService.getCard(cardId);

			// Update Child's "parents" checklist with Parent's ShortURL
			const parentsChecklist = getOrCreateChecklist(cardId, CONFIG.CHECKLIST_NAMES.PARENTS);
			addIfMissing(parentsChecklist, parentCard.shortUrl);

			// Update Parent's "children" checklist with Child's ShortURL
			const childrenChecklist = getOrCreateChecklist(parentCard.id, CONFIG.CHECKLIST_NAMES.CHILDREN);
			addIfMissing(childrenChecklist, card.shortUrl);
		},

		/**
		 * Resolves a card by ID, ShortURL, or Name.
		 */
		findCard(identifier) {
			// 1. Check if it's an ID (usually 24 hex chars)
			if (/^[0-9a-fA-F]{24}$/.test(identifier)) {
				try { return TrelloService.getCard(identifier); } catch (e) { }
			}

			// 2. Check if it's a ShortURL or ShortLink
			const shortlinkMatch = identifier.match(/(?:trello\.com\/c\/|)([a-zA-Z0-9]+)/);
			if (shortlinkMatch) {
				try { return TrelloService.getCard(shortlinkMatch[1]); } catch (e) { }
			}

			// 3. Fallback to Name (Search API) - Note: This might be slow
			// We could ideally look through cached cards if we had a full board fetch.
			return null; // For now, ID and ShortURL are preferred as per requirements pattern match.
		}
	};
})();
