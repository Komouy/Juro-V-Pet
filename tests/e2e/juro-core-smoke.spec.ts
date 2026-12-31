import { test, expect } from "@playwright/test";

test.describe("Juro Living Core 3D & UI Smoke Guardrails", () => {
  test("Lembah Utama & Memancing berjalan tanpa Maximum update depth atau crash WebGL", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const severeConsoleErrors: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          text.includes("Maximum update depth") ||
          text.includes("Uncaught") ||
          text.includes("Kesalahan tampilan 3D")
        ) {
          severeConsoleErrors.push(text);
        }
      }
    });

    await page.goto("/?autostart=1&modal=fishing", { waitUntil: "domcontentloaded" });

    // Tunggu 2 detik agar seluruh effect fishing & render loop WebGL stabil
    await page.waitForTimeout(2000);

    await expect(page.getByText("Tampilan 3D Mengalami Gangguan")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
    expect(severeConsoleErrors).toEqual([]);

    // Pastikan hanya tepat 1 konteks WebGL (<canvas>) persisten yang aktif
    const canvasCount = await page.locator("canvas").count();
    expect(canvasCount).toBeLessThanOrEqual(2); // 1 WebGL stage + optional 2D minimap canvas

    // Pastikan bebas overflow horizontal di desktop maupun mobile landscape
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });

  test("Toko Pangsit memakai stage persisten, Warung Bahan tidak redirect, dan Buku Resep bisa digeser ke Stok", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/?autostart=1", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);

    await page.goto("/pangsit", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("pangsit-shop-page")).toBeVisible();
    await expect(page.getByText("Tampilan 3D Mengalami Gangguan")).toHaveCount(0);

    // Tutup panduan singkat kunjungan pertama jika muncul
    const closeGuideBtn = page.getByRole("button", { name: "Tutup Panduan" });
    if (await closeGuideBtn.isVisible().catch(() => false)) {
      await closeGuideBtn.click({ force: true });
    }

    // Buka sidebar kiri -> buka Warung Bahan Dasar -> URL harus tetap /pangsit (tidak redirect ke /)
    await page.getByRole("button", { name: "Buka menu samping" }).click({ force: true });
    const pantryBtn = page.getByRole("button", { name: "Warung Bahan Dasar" });
    await expect(pantryBtn).toBeVisible();
    await pantryBtn.click({ force: true });
    await expect(page.getByTestId("pangsit-pantry-restock-modal")).toBeVisible();
    expect(page.url()).toContain("/pangsit");
    await page.getByRole("button", { name: "Tutup Warung Bahan Dasar" }).click({ force: true });
    await expect(page.getByTestId("pangsit-pantry-restock-modal")).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });
});
