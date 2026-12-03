import { describe, expect, it } from "vitest";

import {
  DESKTOP_APP_DOWNLOAD_URL,
  DESKTOP_APP_FILE_NAME,
  SOURCE_ZIP_DOWNLOAD_URL,
  SOURCE_ZIP_FILE_NAME,
} from "@/lib/downloads";

// The desktop package is far too large for the repository, so it is served as a
// GitHub Release asset. If that URL ever changes, the download buttons break.
describe("Downloads", () => {
  it("points the Windows desktop download at the GitHub release asset", () => {
    expect(DESKTOP_APP_DOWNLOAD_URL).toBe(
      "https://github.com/kevinklein348/hearthside-code-companion/releases/download/Nodus.exe/Nodus-win32-x64.zip",
    );
    expect(DESKTOP_APP_FILE_NAME).toBe("Nodus-win32-x64.zip");
  });

  it("keeps the source package as the local zip download", () => {
    expect(SOURCE_ZIP_DOWNLOAD_URL).toBe("/downloads/nodus-lokal.zip");
    expect(SOURCE_ZIP_FILE_NAME).toBe("nodus-lokal.zip");
  });
});
