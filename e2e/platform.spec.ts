import { expect, test } from "@playwright/test";

test.describe("Public platform and CSS integrity", () => {
  test("homepage renders with loaded CSS and zero runtime errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Structured online mock examinations built for serious NCET aspirants/i,
      })
    ).toBeVisible();

    const exploreBtn = page
      .getByRole("link", { name: /Explore Mock Tests/i })
      .first();
    await expect(exploreBtn).toBeVisible();

    // Verify Tailwind primary navy color actually loaded on the CTA button
    const bgColor = await exploreBtn.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    expect(bgColor).toBe("rgb(15, 39, 74)");

    await expect(page.locator("#full-length-exams")).toBeVisible();
    await expect(page.locator("#subject-practice")).toBeVisible();
    await expect(page.locator("#features")).toBeVisible();
    await expect(page.locator("#how-it-works")).toBeVisible();
    await expect(page.locator("#faq")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("public routes render cleanly without errors", async ({ page }) => {
    for (const path of ["/mock-tests", "/about", "/contact", "/login", "/register"]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
    }
  });

  test("mobile viewport has no horizontal overflow and mobile menu works", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    const menuButton = page.getByRole("button", {
      name: /Open navigation menu/i,
    });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    await expect(
      page.getByRole("navigation", { name: /Mobile navigation/i })
    ).toBeVisible();
  });
});

test.describe("Dark mode persistence", () => {
  test("toggles dark mode and persists selected palettes across reload", async ({
    page,
  }) => {
    await page.goto("/");

    const toggle = page.getByRole("button", { name: /Switch to dark mode/i });
    await expect(toggle).toBeVisible();
    await toggle.click();

    await expect(page.locator("html")).toHaveClass(/dark/);
    // Default dark palette is neutral graphite (#0d0f12 -> rgb(13, 15, 18))
    const graphiteBg = await page
      .locator("body")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(graphiteBg).toBe("rgb(13, 15, 18)");

    // Open palette picker and switch to True Black dark palette
    await page.getByRole("button", { name: /Choose color palette/i }).click();
    await page.getByRole("button", { name: /True Black/i }).click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-dark-palette",
      "oled-black"
    );

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute(
      "data-dark-palette",
      "oled-black"
    );

    // Switch to Warm Paper light palette
    await page.getByRole("button", { name: /Choose color palette/i }).click();
    await page.getByRole("button", { name: /Warm Paper/i }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute(
      "data-light-palette",
      "warm-paper"
    );
  });
});

test.describe("Authorization and API security boundaries", () => {
  test("protected routes redirect unauthenticated users to /login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.goto("/practice");
    await expect(page).toHaveURL(/\/login\?next=%2Fpractice/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("exam API endpoints reject unauthenticated and malformed requests", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const healthJson = (await health.json()) as Record<string, unknown>;
    expect(healthJson.status).toBe("ok");
    expect(JSON.stringify(healthJson)).not.toContain("sb_secret_");

    const unauthMalformedStart = await request.post(
      "/api/exams/not-a-uuid/start"
    );
    expect(unauthMalformedStart.status()).toBe(401);

    const unauthStart = await request.post(
      "/api/exams/11111111-1111-4111-8111-111111111111/start"
    );
    expect(unauthStart.status()).toBe(401);

    const unauthSave = await request.patch(
      "/api/attempts/11111111-1111-4111-8111-111111111111/responses",
      {
        data: {
          questionId: "22222222-2222-4222-8222-222222222222",
          selectedOption: "A",
          isMarkedForReview: false,
        },
      }
    );
    expect(unauthSave.status()).toBe(401);

    const unauthSubmit = await request.post(
      "/api/attempts/11111111-1111-4111-8111-111111111111/submit",
      { data: { reason: "manual" } }
    );
    expect(unauthSubmit.status()).toBe(401);

    const unauthPracticeQuestions = await request.get(
      "/api/practice/questions?subjectId=11111111-1111-4111-8111-111111111111&topicId=all"
    );
    expect(unauthPracticeQuestions.status()).toBe(401);

    const unauthPracticeCheck = await request.post("/api/practice/check", {
      data: {
        questionId: "11111111-1111-4111-8111-111111111111",
        mode: "reveal",
      },
    });
    expect(unauthPracticeCheck.status()).toBe(401);

    const unauthSync = await request.get(
      "/api/attempts/11111111-1111-4111-8111-111111111111/sync"
    );
    expect(unauthSync.status()).toBe(401);

    const unauthRetry = await request.post(
      "/api/attempts/11111111-1111-4111-8111-111111111111/retry-incorrect"
    );
    expect(unauthRetry.status()).toBe(401);

    const unauthBookmarks = await request.get("/api/bookmarks");
    expect(unauthBookmarks.status()).toBe(401);

    const unauthReports = await request.post("/api/reports", {
      data: {
        questionId: "11111111-1111-4111-8111-111111111111",
        reason: "typo",
      },
    });
    expect(unauthReports.status()).toBe(401);

    const unauthBulkTemplate = await request.get(
      "/api/admin/questions/template?format=csv"
    );
    expect(unauthBulkTemplate.status()).toBe(403);

    const unauthBulkPreview = await request.post(
      "/api/admin/questions/bulk-preview",
      { data: { rows: [] } }
    );
    expect([401, 403]).toContain(unauthBulkPreview.status());

    const unauthBulkImport = await request.post(
      "/api/admin/questions/bulk-import",
      { data: { rows: [] } }
    );
    expect([401, 403]).toContain(unauthBulkImport.status());
  });
});

