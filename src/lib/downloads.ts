/**
 * Central place for every download a visitor can start from the site.
 *
 * The Windows desktop package is served as a GitHub Release asset because it is
 * far too large for the repository itself (GitHub blocks files over 100 MB).
 * The source package stays in `public/downloads/` and is served by the app.
 */

export const DESKTOP_APP_DOWNLOAD_URL =
  "https://github.com/kevinklein348/hearthside-code-companion/releases/download/Nodus.exe/Nodus-win32-x64.zip";

export const DESKTOP_APP_FILE_NAME = "Nodus-win32-x64.zip";

export const SOURCE_ZIP_DOWNLOAD_URL = "/downloads/nodus-lokal.zip";

export const SOURCE_ZIP_FILE_NAME = "nodus-lokal.zip";
