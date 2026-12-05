# Privacy

YT Downloader has no analytics, advertising, account system, or hosted download service.

When you click the extension, Chrome's `activeTab` permission lets it read the active page's URL and title. Clicking Download sends the selected video link, quality, and output folder to the helper installed on the same PC. Chrome Native Messaging is restricted to this extension's fixed ID. No local network server is opened.

The helper and its media tools contact YouTube and the media delivery servers needed for the selected download. Setup and manual tool updates contact the official GitHub upstream projects to obtain their release files. Building an installer from source also contacts the official Node.js distribution service. Those services receive the network information associated with these requests.

Quality and save-folder preferences stay in Chrome's local extension storage. Current job status stays in session storage. Media files remain in the folder the user selects. Setup logs can contain local installation paths and download errors.

The extension does not read browser cookies, passwords, other tabs, or browsing history. It has no website host permissions and injects no scripts into YouTube pages. The helper does not use login cookies, bypass DRM, or handle CAPTCHA challenges.

Remove the extension through Chrome and the helper through Windows Installed Apps. Uninstalling the helper keeps downloaded media. Clear the extension's stored data by removing it in Chrome.
