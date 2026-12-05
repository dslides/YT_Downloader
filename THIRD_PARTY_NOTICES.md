# Third-party components

The Windows installer includes a private, unmodified Node.js 24 runtime from the official Node.js distribution. The runtime's complete LICENSE file, including bundled component notices, is installed beside `runtime/node.exe`. Its exact source URL and SHA256 checksum are recorded in each release's build information.

Node.js: https://nodejs.org/ — sources and license: https://github.com/nodejs/node

yt-dlp and FFmpeg are downloaded directly from their upstream release projects during setup. Their binaries are not embedded in this installer or checked into this repository. Setup verifies yt-dlp against its official SHA256 list and FFmpeg against its GitHub release SHA256 digest.

- yt-dlp: https://github.com/yt-dlp/yt-dlp — source: https://github.com/yt-dlp/yt-dlp — license and bundled executable notices: https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE and https://github.com/yt-dlp/yt-dlp/blob/master/THIRD_PARTY_LICENSES.txt
- FFmpeg build project: https://github.com/yt-dlp/FFmpeg-Builds — build scripts and source provenance are provided there. FFmpeg source: https://ffmpeg.org/download.html and https://git.ffmpeg.org/ffmpeg.git. The selected upstream Windows build is labeled GPL; see https://ffmpeg.org/legal.html.

Windows installers are compiled with Inno Setup: https://jrsoftware.org/isinfo.php. Its license is available at https://jrsoftware.org/files/is/license.txt.
