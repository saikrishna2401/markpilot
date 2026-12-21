import fs from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("MarkPilot static app", () => {
  test("verifies both planning modes, subjects, marks, direct link, refresh persistence, and CSV/PDF exports", async ({
    page,
    context,
  }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await page.goto("/");

    // Verify branding, formula, and local-storage notice
    await expect(
      page.getByRole("heading", { name: "Plan your marks. Know your target." }),
    ).toBeVisible();
    await expect(page.getByText(/not synced across devices/i).first()).toBeVisible();

    // Mode A worked example: Mid-1 (22/30 -> 11/15, 4, 8 = 23), target 25 -> needs 25.5
    await expect(page.getByText("You need at least 25.5/30 in Mid-2.")).toBeVisible();
    await expect(page.getByText("= 11/15")).toBeVisible();

    // Verify odd written exam rounds UP: 23 -> 12/15, 29 -> 15/15
    await page.locator("#m1-written").fill("23");
    await expect(page.getByText("= 12/15")).toBeVisible();
    await page.locator("#m1-written").fill("29");
    await expect(page.getByText("= 15/15")).toBeVisible();
    await page.locator("#m1-written").fill("22");
    await expect(page.getByText("= 11/15")).toBeVisible();

    // Save calculation from landing calculator
    await page.getByRole("button", { name: "Save calculation" }).click();
    await expect(page.getByText("Calculation saved to history.")).toBeVisible();

    // Switch to Mode B ("I know my target") and verify 5 calculated combinations at target 25
    await page.getByRole("tab", { name: "I know my target" }).click();
    await expect(page.getByText(/Showing 5 calculated combinations/i)).toBeVisible();

    // Navigate to Subjects and create a subject
    await page.goto("/subjects/");
    await page.getByRole("button", { name: "Add subject" }).click();
    await page.getByLabel("Subject name").fill("Operating Systems");
    await page.getByLabel("Target final score (out of 30)").fill("25");
    await page.getByRole("dialog").getByRole("button", { name: "Add subject" }).click();

    const osLink = page.locator("a:visible", { hasText: "Operating Systems" }).first();
    await expect(osLink).toBeVisible();
    const detailHref = await osLink.getAttribute("href");
    expect(detailHref).toMatch(/^\/subjects\/detail\/\?id=/);

    // Open the subject-detail link directly in a brand-new tab/page (cold load)
    const directPage = await context.newPage();
    directPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    directPage.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });
    await directPage.goto(detailHref!);
    await expect(
      directPage.getByRole("heading", { name: "Operating Systems" }),
    ).toBeVisible();

    // Enter odd Mid-1 (23 -> 12) and odd Mid-2 (25 -> 13) marks on the directly opened page and save
    await directPage.locator("#detail-m1-w").fill("23");
    await expect(directPage.getByText("= 12/15")).toBeVisible();
    await directPage.locator("#detail-m1-a").fill("4");
    await directPage.locator("#detail-m1-q").fill("8"); // total = 24
    await directPage.locator("#detail-m2-w").fill("25");
    await expect(directPage.getByText("= 13/15")).toBeVisible();
    await directPage.locator("#detail-m2-a").fill("4.5");
    await directPage.locator("#detail-m2-q").fill("8"); // total = 25.5
    await directPage.getByRole("button", { name: "Save marks" }).click();
    // Final = 0.8 * 25.5 + 0.2 * 24 = 20.4 + 4.8 = 25.20
    await expect(directPage.getByText(/Final score: 25\.20/)).toBeVisible();

    // Hard refresh the direct subject-detail link and confirm persistence
    await directPage.reload();
    await expect(
      directPage.getByRole("heading", { name: "Operating Systems" }),
    ).toBeVisible();
    await expect(directPage.getByText("25.20/30").first()).toBeVisible();
    await expect(directPage.locator("#detail-m1-w")).toHaveValue("23");
    await expect(directPage.locator("#detail-m2-w")).toHaveValue("25");
    await directPage.close();

    // Also test a second subject with formula-like name to verify CSV formula neutralization
    await page.goto("/subjects/");
    await page.getByRole("button", { name: "Add subject" }).click();
    await page.getByLabel("Subject name").fill("=SUM(1,2) Security Test");
    await page.getByLabel("Target final score (out of 30)").fill("24");
    await page.getByRole("dialog").getByRole("button", { name: "Add subject" }).click();
    await expect(
      page.locator("a:visible", { hasText: "=SUM(1,2) Security Test" }).first(),
    ).toBeVisible();

    // Navigate to Dashboard, Performance, History, Settings
    await page.goto("/dashboard/");
    await expect(page.getByText("25.20").first()).toBeVisible();

    await page.goto("/performance/");
    await expect(
      page.getByRole("heading", { name: "Performance", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Operating Systems").first()).toBeVisible();

    await page.goto("/history/");
    await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
    await expect(page.getByText("Mid-1 plan")).toBeVisible();

    // Verify Reports page + real CSV & PDF file downloads
    await page.goto("/reports/");
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(page.getByText("Operating Systems").first()).toBeVisible();

    // Test CSV download
    const csvDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toMatch(/^markpilot-report-.*\.csv$/);
    const csvPath = await csvDownload.path();
    expect(csvPath).toBeTruthy();
    const csvBytes = fs.readFileSync(csvPath!);
    // UTF-8 BOM check (EF BB BF)
    expect(csvBytes[0]).toBe(0xef);
    expect(csvBytes[1]).toBe(0xbb);
    expect(csvBytes[2]).toBe(0xbf);
    const csvText = csvBytes.toString("utf8");
    expect(csvText).toContain("Operating Systems");
    expect(csvText).toContain("25.20");
    // Odd written exam 23 -> 12, 25 -> 13
    expect(csvText).toContain('"23","12","4","8","24"');
    expect(csvText).toContain('"25","13","4.5","8","25.5"');
    expect(csvText).toContain("Calculated from marks entered by the student. Not an official record.");
    // Formula-injection neutralization check
    expect(csvText).toContain("\"'=SUM(1,2) Security Test\"");

    // Test PDF download
    const pdfDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export PDF" }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/^markpilot-report-.*\.pdf$/);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.length).toBeGreaterThan(1000);
    // Valid PDF magic header "%PDF-"
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Settings page local-storage notice
    await page.goto("/profile/");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(
      page.getByRole("main").getByText(/not synced across devices/i),
    ).toBeVisible();

    // Ensure zero console errors or HTTP 4xx/5xx responses occurred
    expect(failedRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("keeps keyboard focus inside subject dialog inputs while typing slowly and quickly", async ({
    page,
  }) => {
    await page.goto("/subjects/");

    // 1. Open Add subject dialog and verify initial focus is the name input, not Close (×)
    await page.getByRole("button", { name: "Add subject" }).click();
    const nameInput = page.getByLabel("Subject name");
    const closeBtn = page.getByRole("button", { name: "Close dialog" });
    await expect(nameInput).toBeFocused();
    await expect(closeBtn).not.toBeFocused();

    // 2. Type slowly (longer than old 10ms timeout) and verify focus stays in input
    await page.keyboard.type("Discrete ", { delay: 40 });
    await expect(nameInput).toBeFocused();
    await expect(closeBtn).not.toBeFocused();

    // 3. Type quickly and verify complete value
    await page.keyboard.type("Mathematics", { delay: 0 });
    await expect(nameInput).toBeFocused();
    await expect(nameInput).toHaveValue("Discrete Mathematics");

    // 4. Move intentionally to Target field with click, type, confirm focus stays
    const targetInput = page.getByLabel("Target final score (out of 30)");
    await targetInput.click();
    await targetInput.fill("");
    await page.keyboard.type("26.5", { delay: 40 });
    await expect(targetInput).toBeFocused();
    await expect(targetInput).toHaveValue("26.5");

    // Submit first subject
    await page.getByRole("dialog").getByRole("button", { name: "Add subject" }).click();
    await expect(
      page.locator("a:visible", { hasText: "Discrete Mathematics" }).first(),
    ).toBeVisible();

    // 5. Add a second subject via Bulk add and verify textarea keeps focus
    await page.getByRole("button", { name: "Bulk add" }).click();
    const bulkTextarea = page.getByLabel("Subjects (one per line)");
    await expect(bulkTextarea).toBeFocused();
    await page.keyboard.type("Compiler Design", { delay: 40 });
    await expect(bulkTextarea).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Computer Networks", { delay: 0 });
    await expect(bulkTextarea).toBeFocused();
    await page.getByRole("dialog").getByRole("button", { name: "Add subjects" }).click();
    await expect(
      page.locator("a:visible", { hasText: "Compiler Design" }).first(),
    ).toBeVisible();

    // 6. Edit an existing subject name slowly and verify focus never jumps to ×
    await page.locator('button[aria-label="Edit Discrete Mathematics"]:visible').first().click();
    await expect(nameInput).toBeFocused();
    await nameInput.fill("");
    await page.keyboard.type("Linear Algebra", { delay: 40 });
    await expect(nameInput).toBeFocused();
    await expect(nameInput).toHaveValue("Linear Algebra");
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
    await expect(
      page.locator("a:visible", { hasText: "Linear Algebra" }).first(),
    ).toBeVisible();

    // 7. Delete multiple subjects cleanly
    await page.locator('button[aria-label="Delete Compiler Design"]:visible').first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete subject" }).click();
    await page.locator('button[aria-label="Delete Computer Networks"]:visible').first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete subject" }).click();
    await expect(page.locator("a:visible", { hasText: "Compiler Design" })).toHaveCount(0);
    await expect(page.locator("a:visible", { hasText: "Linear Algebra" }).first()).toBeVisible();

    // 8. Verify Close (×) button still works and Escape still closes the dialog
    await page.getByRole("button", { name: "Add subject" }).click();
    await expect(nameInput).toBeFocused();
    await page.getByRole("button", { name: "Close dialog" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Add subject" }).click();
    await expect(nameInput).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("has no horizontal overflow and supports dark theme toggle", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    await page.getByRole("button", { name: "Use dark theme" }).click();
    const isDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(isDark).toBe(true);

    // Persists after refresh
    await page.reload();
    const stillDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(stillDark).toBe(true);
  });
});
