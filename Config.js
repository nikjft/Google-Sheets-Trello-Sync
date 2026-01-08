/**
 * Config.js
 * Handles credential management and global constants.
 */

const CONFIG = {
	get TRELLO_API_KEY() {
		return PropertiesService.getUserProperties().getProperty('TRELLO_API_KEY') || '';
	},
	get TRELLO_API_TOKEN() {
		return PropertiesService.getUserProperties().getProperty('TRELLO_API_TOKEN') || '';
	},
	REQUIRED_HEADERS: [
		"name", "board", "members", "list", "description", "start", "due",
		"parents", "children", "labels", "shorturl", "id", "complete",
		"archived", "lastupdated", "lastsynced", "syncresult"
	],
	CHECKLIST_NAMES: {
		PARENTS: 'parents',
		CHILDREN: 'children'
	},
	SYNC_STATUS: {
		UPDATED_TRELLO: 'Updated from sheet',
		UPDATED_SHEET: 'Updated from Trello',
		CREATED_CARD: 'Created new card',
		INVALID_LIST: 'INVALID LIST NAME',
		ARCHIVED: 'ARCHIVED',
		ERROR: 'Error: '
	}
};

/**
 * Saves Trello credentials to User Properties.
 */
function setTrelloCredentials(key, token) {
	const props = PropertiesService.getUserProperties();
	props.setProperty('TRELLO_API_KEY', key);
	props.setProperty('TRELLO_API_TOKEN', token);
}
