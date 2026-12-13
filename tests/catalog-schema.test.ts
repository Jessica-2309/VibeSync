import assert from "node:assert/strict";
import test from "node:test";
import { CatalogTrackSchema } from "@/lib/catalog/schema";
import { safeHttpUrl } from "@/utils/url";

const baseTrack = {
  source: "fixture",
  sourceId: "track-1",
  title: "Test track",
  artist: "Test artist",
};

test("catalog media URLs accept only HTTP and HTTPS protocols", () => {
  const urlFields = [
    "externalUrl",
    "artworkUrl",
    "previewUrl",
    "licenseUrl",
  ] as const;
  for (const protocol of ["http", "https"]) {
    for (const field of urlFields) {
      assert.equal(
        CatalogTrackSchema.safeParse({
          ...baseTrack,
          [field]: `${protocol}://music.example/track/1`,
        }).success,
        true,
        `expected ${field} to accept ${protocol}`,
      );
    }
  }

  const unsafeUrls = [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "not a URL",
  ];
  for (const field of urlFields) {
    for (const unsafeUrl of unsafeUrls) {
      assert.equal(
        CatalogTrackSchema.safeParse({
          ...baseTrack,
          [field]: unsafeUrl,
        }).success,
        false,
        `expected ${field} to reject ${unsafeUrl}`,
      );
    }
  }
});

test("rendered media URL helper allows only HTTP and HTTPS", () => {
  assert.equal(
    safeHttpUrl("https://music.example/track/1"),
    "https://music.example/track/1",
  );
  assert.equal(
    safeHttpUrl("http://music.example/track/1"),
    "http://music.example/track/1",
  );
  for (const unsafeUrl of [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "not a URL",
  ]) {
    assert.equal(safeHttpUrl(unsafeUrl), null);
  }
  assert.equal(safeHttpUrl(null), null);
});
