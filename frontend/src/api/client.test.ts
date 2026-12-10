import { vi } from "vitest";
import { jsonResponse, stubApi } from "../test/appHelpers";
import { api, ApiError, queryString } from "./client";

afterEach(() => vi.unstubAllGlobals());

test("queryString drops empty values and is empty when nothing is left", () => {
  expect(queryString()).toBe("");
  expect(queryString({ q: "", a: null, b: undefined })).toBe("");
  expect(queryString({ q: "acme", page: 2, open: true })).toBe("?q=acme&page=2&open=true");
});

test("get sends the params; post and patch send JSON; del sends DELETE", async () => {
  const calls = stubApi(() => ({ ok: 1 }));
  expect(await api.get("/deals", { q: "x" })).toEqual({ ok: 1 });
  await api.post("/deals", { name: "A" });
  await api.patch("/deals/3", { name: "B" });
  await api.del("/deals/3");
  expect(calls).toEqual([
    { method: "GET", url: "/api/deals?q=x", body: undefined },
    { method: "POST", url: "/api/deals", body: { name: "A" } },
    { method: "PATCH", url: "/api/deals/3", body: { name: "B" } },
    { method: "DELETE", url: "/api/deals/3", body: undefined },
  ]);
});

test("a 204 or an empty body gives undefined", async () => {
  stubApi(() => new Response(null, { status: 204 }));
  expect(await api.del("/deals/1")).toBeUndefined();
  stubApi(() => new Response("", { status: 200 }));
  expect(await api.get("/meta")).toBeUndefined();
});

test("a server that can't be reached gives a friendly error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  await expect(api.get("/meta")).rejects.toMatchObject({
    status: 0,
    message: "Can't reach Accountable's server. Is it running?",
  });
});

test.each([
  [409, { detail: "That name is taken" }, "That name is taken"],
  [422, { detail: [{ msg: "Value error, Enter a name", loc: ["body"] }] }, "Enter a name"],
  [422, { detail: [{ loc: ["body"] }] }, "Some fields need fixing."],
  [500, {}, "Something went wrong on the server. Try again."],
  [404, {}, "The request couldn't be completed."],
])("an error response with status %i becomes an ApiError", async (status, body, message) => {
  stubApi(() => jsonResponse(body, status));
  const err = await api.get("/x").catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status, message, detail: (body as { detail?: unknown }).detail });
});
