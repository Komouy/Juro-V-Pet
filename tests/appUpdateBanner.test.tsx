// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppUpdateNotificationBanner } from "../src/components/ui/AppUpdateNotificationBanner";
import * as appUpdateService from "../src/services/appUpdateService";

describe("AppUpdateNotificationBanner", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("displays automatic update notification banner when a newer release exists and dismisses cleanly", async () => {
    vi.spyOn(appUpdateService, "checkForAppUpdate").mockResolvedValue({
      status: "update-available",
      currentVersion: "1.0.0",
      latestVersion: "1.1.0",
      downloadUrl:
        "https://github.com/Komouy/JURO-Si-Pangsit/releases/latest/download/Juro-Virtual-Pet.apk",
      releaseUrl: "https://github.com/Komouy/JURO-Si-Pangsit/releases",
    });

    const { container } = render(React.createElement(AppUpdateNotificationBanner));

    await waitFor(() => {
      expect(screen.getByTestId("app-update-notification-banner")).toBeTruthy();
    });

    expect(screen.getByText("Pembaruan v1.1.0 Tersedia")).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\b\d+\s*\/\s*\d+\b/);
    expect(container.textContent ?? "").not.toMatch(/[()]/);

    fireEvent.click(screen.getByTestId("app-update-dismiss-btn"));
    expect(screen.queryByTestId("app-update-notification-banner")).toBeNull();
  });

  it("stays hidden when app is already up-to-date", async () => {
    vi.spyOn(appUpdateService, "checkForAppUpdate").mockResolvedValue({
      status: "up-to-date",
      currentVersion: "1.1.0",
      latestVersion: "1.1.0",
      downloadUrl: appUpdateService.DEFAULT_APK_DOWNLOAD_URL,
      releaseUrl: appUpdateService.DEFAULT_RELEASES_PAGE_URL,
    });

    render(React.createElement(AppUpdateNotificationBanner));

    await waitFor(() => {
      expect(appUpdateService.checkForAppUpdate).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId("app-update-notification-banner")).toBeNull();
  });
});
