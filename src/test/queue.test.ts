import { beforeAll, describe, expect, it } from "vitest";

// The player is plain JavaScript in public/meloop; load its queue rules as the browser would.
type QueueRules = {
  nextIndex: (index: number, length: number, repeat: string, isAuto: boolean) => number;
  previousIndex: (index: number, length: number, repeat: string) => number;
  shuffleKeepingCurrent: (ids: string[], currentId: string, random?: () => number) => string[];
  insertAfter: (ids: string[], index: number, id: string) => { ids: string[]; index: number };
};

let queue: QueueRules;

beforeAll(async () => {
  const path = "../../public/meloop/js/queue.js";
  await import(/* @vite-ignore */ path);
  queue = (globalThis as unknown as { Meloop: { queue: QueueRules } }).Meloop.queue;
});

describe("Meloop queue rules", () => {
  it("autoplays the next song when one finishes", () => {
    expect(queue.nextIndex(0, 3, "off", true)).toBe(1);
  });

  it("stops after the last song when repeat is off", () => {
    expect(queue.nextIndex(2, 3, "off", true)).toBe(-1);
  });

  it("starts the playlist over with repeat all", () => {
    expect(queue.nextIndex(2, 3, "all", true)).toBe(0);
  });

  it("replays the same song with repeat one, but Next still moves on", () => {
    expect(queue.nextIndex(1, 3, "one", true)).toBe(1);
    expect(queue.nextIndex(1, 3, "one", false)).toBe(2);
  });

  it("goes back one song, wrapping to the end only with repeat all", () => {
    expect(queue.previousIndex(2, 3, "off")).toBe(1);
    expect(queue.previousIndex(0, 3, "off")).toBe(0);
    expect(queue.previousIndex(0, 3, "all")).toBe(2);
  });

  it("shuffles every song exactly once and keeps the current one first", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const shuffled = queue.shuffleKeepingCurrent(ids, "c");
    expect(shuffled[0]).toBe("c");
    expect([...shuffled].sort()).toEqual(ids);
  });

  it("queues a song right after the current one without duplicating it", () => {
    expect(queue.insertAfter(["a", "b", "c"], 1, "a")).toEqual({ ids: ["b", "a", "c"], index: 0 });
    expect(queue.insertAfter(["a", "b"], 0, "z")).toEqual({ ids: ["a", "z", "b"], index: 0 });
  });
});
