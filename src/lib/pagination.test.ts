import { describe, it, expect, vi } from "vitest";
import { allRows } from "./supabase";
describe("complete financial reads", () => {
  it("includes rows beyond the API response limit", async () => {
    const rows = Array.from({ length: 1201 }, (_, id) => ({ id }));
    const page = vi.fn(async (from: number, to: number) => ({
      data: rows.slice(from, to + 1),
      error: null,
    }));
    const found = await allRows(page);
    expect(found).toHaveLength(1201);
    expect(found[1200].id).toBe(1200);
    expect(page).toHaveBeenCalledTimes(3);
  });
  it("fails instead of presenting incomplete totals when a later response fails", async () => {
    const page = vi.fn(async (from: number) =>
      from === 0
        ? {
            data: Array.from({ length: 500 }, (_, id) => ({ id })),
            error: null,
          }
        : { data: null, error: { message: "Network unavailable" } },
    );
    await expect(allRows(page)).rejects.toThrow("Network unavailable");
  });
});
