import { expect, test } from "@playwright/test";
import { z } from "zod";

const savedPlaylistResponseSchema = z.object({
  data: z.object({ id: z.string().uuid() }),
});

test("mood composer chips populate the accessible input", async ({ page }) => {
  await page.goto("/");

  const prompt = page.getByRole("textbox", {
    name: "Describe the mood or moment you want music for",
  });
  await page.getByRole("button", { name: "Rainy evening" }).click();

  await expect(prompt).toHaveValue("Rainy evening");
  await expect(
    page.getByRole("button", { name: "Discover my vibe" }),
  ).toBeEnabled();
});

test("recommendation page shows a clear service error and no fake tracks", async ({
  page,
}) => {
  await page.route("**/api/recommendations", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "OPENAI_QUOTA_OR_RATE_LIMIT",
          message:
            "OpenAI quota or rate limits are currently preventing recommendations. Check OpenAI billing and rate limits.",
        },
        requestId: "7d75ddf8-b1e7-48aa-85cd-58852660f032",
      }),
    }),
  );
  await page.goto("/recommendations?query=Rainy%20evening");

  await expect(
    page.getByRole("heading", { name: "We couldn’t find your mix" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Check OpenAI billing and rate limits/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Save playlist" })).toHaveCount(
    0,
  );
});

test("database flow: recommend, save, edit, remove, and delete", async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_DATABASE_URL,
    "Set TEST_DATABASE_URL to an isolated migrated database with imported tracks and embeddings.",
  );

  let playlistId: string | undefined;
  try {
    await page.goto("/");
    await page.getByRole("textbox", {
      name: "Describe the mood or moment you want music for",
    }).fill("Music for a peaceful rainy evening");
    await page.getByRole("button", { name: "Discover my vibe" }).click();

    await expect(page).toHaveURL(/\/recommendations\?query=/);
    await expect(
      page.getByRole("heading", { name: "Your tracklist" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("article").filter({ has: page.getByText(/%/) }).first()).toBeVisible();
    await page.getByRole("button", { name: "Mood journey" }).click();
    await expect(page.getByRole("heading", { name: "Unwind", exact: true })).toBeVisible({
      timeout: 30_000,
    });

    const saveResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname === "/api/playlists",
    );
    await page.getByRole("button", { name: "Save playlist" }).click();
    const saveResponse = await saveResponsePromise;
    const savedPlaylist = savedPlaylistResponseSchema.safeParse(
      await saveResponse.json(),
    );
    if (saveResponse.ok() && savedPlaylist.success) {
      playlistId = savedPlaylist.data.data.id;
    }
    expect(saveResponse.ok()).toBeTruthy();
    expect(savedPlaylist.success).toBe(true);
    await expect(page).toHaveURL(/\/playlists\/[0-9a-f-]+$/i, {
      timeout: 20_000,
    });
    const savedId = page.url().match(/\/playlists\/([0-9a-f-]+)$/i)?.[1];
    expect(savedId).toBe(playlistId);
    await expect(page.getByText(/Unwind · \d+% energy/)).toBeVisible();

    const title = page.getByRole("textbox", { name: "Playlist title" });
    await title.fill(`E2E saved ${Date.now()}`);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved")).toBeVisible();

    const moveUpButtons = page.getByRole("button", { name: /^Move .* up$/ });
    if ((await moveUpButtons.count()) > 1) {
      await moveUpButtons.nth(1).click();
    }

    await page.getByRole("button", { name: /^Remove / }).first().click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved")).toBeVisible();

    await page.getByRole("button", { name: "Delete playlist" }).click();
    await page.getByRole("button", { name: "Confirm delete" }).click();
    await expect(page).toHaveURL(/\/playlists$/);
    playlistId = undefined;
  } finally {
    if (playlistId) {
      const response = await page.request.delete(
        `/api/playlists/${playlistId}`,
      );
      expect(response.ok()).toBeTruthy();
    }
  }
});

test("primary pages fit mobile, tablet, and desktop viewports", async ({
  page,
}) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/how-it-works", "/playlists"]) {
      await page.goto(path);
      const overflows = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflows, `${path} overflows at ${width}px`).toBe(false);
    }
  }
});
