# Release validation

Target: YT Downloader 0.2.0, Windows x64.

- 19 automated checks passed: URL/path validation, binary Native Messaging framing, local process handling, progress/completion verification, cancellation, helper origin validation, popup reconnection, and per-user configuration.
- Installer compiled with Inno Setup 6.6.1.
- Bundled Node.js 24.23.0 was downloaded from the official Node.js distribution and verified against its SHA256 list. Its complete upstream LICENSE is included.
- A real native-helper download of the selected Atlanta source video succeeded and was verified as H.264 video with AAC audio.
- Installer payload smoke test passed with exit code 0: prerequisite downloads, SHA256 checks, application extraction, runtime extraction, and helper configuration completed. The test build uses a temporary destination and omits registry/uninstall integration because the restricted test account cannot resolve Windows Local AppData or write its normal helper registry entry.
- A second real video download passed using the runtime and media tools from that installed payload. The helper process had only Windows System32 in PATH, with no system Node.js or FFmpeg available. FFprobe confirmed a 37.198-second MP4 with 1280x720 H.264 video and AAC audio.

The installer is unsigned. A complete Chrome extension UI test, per-user registry registration test, and Windows uninstall test on an ordinary user profile remain necessary before treating this beta as a fully validated public product. Chrome still requires manual Load unpacked setup. No macOS, Linux, or ARM64 installer is provided.
