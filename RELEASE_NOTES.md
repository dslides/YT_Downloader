# YT Downloader 0.2.0

A shareable Windows installer for the downloader and Chrome companion extension.

## Install

1. Download `YT-Downloader-Setup-0.2.0-win-x64.exe` and run it on Windows 10/11 x64.
2. Setup includes its own Node.js runtime and downloads verified yt-dlp/FFmpeg tools. No separate Node.js or Python installation is required.
3. Follow the guide opened by setup: Chrome > Extensions > Manage Extensions > Developer mode > Load unpacked. Select the extension folder shown in the guide and pin YT Downloader.

Each friend installs under their own Windows account. No administrator account is required for the intended per-user setup. Internet access and approximately 225 MB of media-tool downloads are needed on first install.

This is an unsigned beta installer, not a Chrome Web Store listing. Chrome setup remains manual. The release targets Windows x64 only; macOS, Linux, and ARM64 installers are not provided.

## Features

- YouTube watch links and Shorts, one download at a time.
- MP4 quality ceilings of 720p, 1080p, or 4K, plus MP3 audio.
- Local save folder, job progress, cancellation, and folder opening.
- Download continues when the popup closes.
- No website host permissions, browser-cookie access, analytics, or local web server.
- Windows uninstaller keeps downloaded media; remove the Chrome extension separately.

## Validation and limits

Native messaging, URL validation, output-path validation, process handling, and installer configuration have automated checks. The previous helper successfully downloaded and verified the Atlanta source clip as H.264 video with AAC audio. The final release validation file records what was tested for this package.

YouTube availability, rate limits, source quality, and format changes can affect downloads. Signed-in-only content, DRM, and CAPTCHA handling are not supported. Download and reuse only content you own or are authorized to use.
