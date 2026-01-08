/**
 * UI.js
 * Menu creation and dialog handling.
 */

function onOpen() {
	const ui = SpreadsheetApp.getUi();
	ui.createMenu('Trello Sync')
		.addItem('Pull Updates from Trello', 'pullUpdatesFromTrello')
		.addItem('Send Updates to Trello', 'sendUpdatesToTrello')
		.addItem('Gather Board Cards', 'gatherBoardCards')
		.addSeparator()
		.addItem('Trello Settings', 'showSettingsDialog')
		.addToUi();
}

/**
 * Entry points for menu items.
 */
function pullUpdatesFromTrello() {
	SyncEngine.pullUpdatesFromTrello();
}

function sendUpdatesToTrello() {
	SyncEngine.sendUpdatesToTrello();
}

function gatherBoardCards() {
	SyncEngine.gatherBoardCards();
}

/**
 * Shows the settings dialog to enter API credentials.
 */
function showSettingsDialog() {
	const ui = SpreadsheetApp.getUi();

	const currentKey = CONFIG.TRELLO_API_KEY;
	const currentToken = CONFIG.TRELLO_API_TOKEN;

	const html = `
    <html>
      <head>
        <link rel="stylesheet" href="https://ssl.gstatic.com/docs/script/css/add-ons1.css">
        <style>
          body { padding: 20px; font-family: 'Google Sans', Roboto, sans-serif; }
          .field { margin: 15px 0; }
          label { display: block; margin-bottom: 5px; font-weight: bold; }
          input { width: 100%; padding: 8px; box-sizing: border-box; }
          .footer { margin-top: 25px; text-align: right; }
          button { padding: 8px 20px; cursor: pointer; }
          .primary { background-color: #4285f4; color: white; border: none; border-radius: 4px; }
          .secondary { background-color: #f1f3f4; color: #3c4043; border: 1px solid #dadce0; border-radius: 4px; margin-right: 10px; }
        </style>
      </head>
      <body>
        <h2>Trello Sync Settings</h2>
        <div class="field">
          <label for="apiKey">Trello API Key</label>
          <input type="text" id="apiKey" value="${currentKey}">
        </div>
        <div class="field">
          <label for="apiToken">Trello API Token</label>
          <input type="password" id="apiToken" value="${currentToken}">
        </div>
        <p style="font-size: 0.9em; color: #5f6368;">
          You can get your API key and token from the <a href="https://trello.com/app-key" target="_blank">Trello Power-Up Admin page</a>.
        </p>
        <div class="footer">
          <button class="secondary" onclick="google.script.host.close()">Cancel</button>
          <button class="primary" onclick="save()">Save</button>
        </div>
        <script>
          function save() {
            const key = document.getElementById('apiKey').value;
            const token = document.getElementById('apiToken').value;
            google.script.run
              .withSuccessHandler(() => google.script.host.close())
              .withFailureHandler(err => alert('Error saving: ' + err))
              .setTrelloCredentials(key, token);
          }
        </script>
      </body>
    </html>
  `;

	const interface = HtmlService.createHtmlOutput(html)
		.setWidth(450)
		.setHeight(350)
		.setTitle('Trello Settings');

	ui.showModalDialog(interface, 'Trello Settings');
}
