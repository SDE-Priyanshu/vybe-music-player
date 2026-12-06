import { beforeAll, describe, expect, it } from "vitest";

// The player is plain JavaScript in public/meloop; load the Jamendo adapter as the browser would.
type Track = { id: string; title: string; artist: string; duration: number; src: string; downloadUrl: string | null };
let toTrack: (result: Record<string, unknown>) => Track | null;

beforeAll(async () => {
  for (const file of ["config", "storage", "jamendo"]) {
    const path = `../../public/meloop/js/${file}.js`;
    await import(/* @vite-ignore */ path);
  }
  toTrack = (globalThis as unknown as { Meloop: { jamendo: { toTrack: typeof toTrack } } }).Meloop.jamendo
    .toTrack;
});

const result = {
  id: "168",
  name: "J'm'e FPM",
  artist_name: "TriFace",
  album_name: "Premiers Jets",
  duration: 183,
  audio: "https://prod-1.storage.jamendo.com/?trackid=168&format=mp32",
  audiodownload: "https://prod-1.storage.jamendo.com/download/track/168/mp32/",
  image: "https://usercontent.jamendo.com?type=album&id=24&width=300",
};

describe("Jamendo download permission", () => {
  it("offers a download only when Jamendo says the artist allows it", () => {
    expect(toTrack({ ...result, audiodownload_allowed: true })?.downloadUrl).toBe(result.audiodownload);
  });

  it("never offers a download for a restricted track, even if a file address is present", () => {
    expect(toTrack({ ...result, audiodownload_allowed: false })?.downloadUrl).toBeNull();
    expect(toTrack({ ...result })?.downloadUrl).toBeNull();
  });

  it("keeps the real title, artist and duration from the catalogue", () => {
    const track = toTrack({ ...result, audiodownload_allowed: false });
    expect(track).toMatchObject({ id: "jm-168", title: "J'm'e FPM", artist: "TriFace", duration: 183 });
  });
});
