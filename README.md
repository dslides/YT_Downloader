# YT Downloader

A Windows local downloader with a Chrome companion extension. Download a video or Short to your PC, then use the file in your editor.

## Install

1. Download **YT-Downloader-Setup-0.2.0-win-x64.exe** from this repository's Releases page.
2. Run setup. It includes its own Node.js runtime and downloads verified yt-dlp/FFmpeg tools. You do not need to install Node.js or Python separately.
3. Follow the guide opened by setup: **Chrome > Extensions > Manage Extensions > Developer mode > Load unpacked**. Select the extension folder shown in the guide.
4. Pin **YT Downloader**. Open a YouTube video, click the extension, choose a format, and click **Download**.

Requirements: **Windows 10/11 x64**, Chrome, internet access during setup, and enough disk space for the runtime, media tools, and your downloads. Setup downloads approximately 225 MB of media tools. This beta installer is unsigned.

Default save folder: your own **Videos\YT Downloader** folder. Change it in the popup. Setup runs under the current Windows account and is designed not to require administrator access.

## Share with friends

Send friends the installer from Releases. Each person runs it on their own PC and completes the one-time Chrome step. Do not send your installed application folder or machine-generated registration file.

This is a manually loaded Chrome companion, **not a Chrome Web Store listing**. Chrome lists extensions facilitating YouTube downloads among common reasons for store rejection. Ordinary Windows installations cannot directly install an independently hosted packed extension. The installer registers only its local helper; it does not change Chrome policies or disable browser protections.

- https://developer.chrome.com/docs/extensions/how-to/distribute
- https://developer.chrome.com/docs/webstore/troubleshooting#prohibited-products

## Features

- One YouTube video or Short at a time; playlist and tracking parameters are discarded.
- MP4 quality ceilings of 720p, 1080p, or 4K, plus MP3 audio.
- H.264 + AAC preferred. Other codecs can be used when those are unavailable; quality depends on the source.
- Local save folder, progress, cancellation, and folder opening.
- Downloads continue when the popup closes.
- Native Messaging to a local helper, with no listening web server.
- No website host permissions, injected page scripts, browser-cookie access, or analytics.

YouTube changes, rate limits, source quality, and availability can affect downloads. This version does not handle DRM, CAPTCHA, or content requiring login cookies.

## Update or uninstall

Use **YT Downloader > Update media tools** in the Windows Start menu to download and verify current upstream tools. Install a newer release to update the application, then click Reload on its extension card in Chrome.

Uninstall **YT Downloader** through Windows Installed Apps. It removes its registered helper when that registry entry still belongs to this installation. Downloaded media stays in its save folder. Remove the extension separately in Chrome.

## Privacy and dependencies

See [PRIVACY.md](PRIVACY.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Node.js is bundled with its complete upstream license. yt-dlp and FFmpeg are downloaded from their official release projects during setup, rather than embedded in our installer.

## Build from source

On Windows x64, install Node.js 22+ and Inno Setup 6, then run:

```powershell
npm test
npm run build
```

No npm packages are required. The build downloads the official Node.js 24 runtime and verifies its SHA256 checksum. Output goes to `dist/`. Keep the manifest's public key unchanged to preserve the extension ID across PCs and updates.

Pushing a new package version to `main` triggers the release workflow. After tests and the build pass, it publishes a GitHub beta release with the installer, companion ZIP, SHA256 checksums, and build information. An existing version's release is kept unchanged. Publishing a release manually can also trigger asset building. Tests cover native messaging, URL/path validation, subprocess handling, popup reconnection, and per-user setup. See `VALIDATION.md` for release-specific checks and remaining limits.

Download and reuse only content you own or are authorized to use. This tool does not determine whether an edit qualifies as fair use.
