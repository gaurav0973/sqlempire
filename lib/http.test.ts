import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => session }));

import { json, publicRoute, readBody, refuse, userRoute } from "./http";

const post = (body: string) => new Request("http://x/", { method: "POST", body });
const answer = async (r: Response) => [r.status, await r.json()];

afterEach(() => {
  session.userId = null;
  vi.restoreAllMocks();
});

describe("userRoute", () => {
  const handler = vi.fn(async (_: Request, __: unknown, userId: string) => json({ userId }));
  const GET = userRoute("test", handler);

  it("refuses a signed-out call without running the handler", async () => {
    expect(await answer(await GET(post(""), undefined))).toEqual([401, { error: "unauthorized" }]);
    expect(handler).not.toHaveBeenCalled();
  });
  it("hands the handler the session's user id", async () => {
    session.userId = "user_1";
    expect(await answer(await GET(post(""), undefined))).toEqual([200, { userId: "user_1" }]);
  });
});

describe("errors", () => {
  const run = async (e: unknown) =>
    answer(
      await publicRoute("test", async () => {
        throw e;
      })(post(""), undefined),
    );

  it("answers a refusal with its status and body", async () => {
    expect(await run(refuse(409, "invalid", { problems: ["no"] }))).toEqual([
      409,
      { error: "invalid", problems: ["no"] },
    ]);
  });
  it("hides the details of an unexpected failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await run(new Error("secret detail"))).toEqual([500, { error: "server_error" }]);
  });
});

describe("readBody", () => {
  const schema = z.object({ n: z.number() });
  const read = async (body: string) =>
    answer(
      await publicRoute("test", async (request) => json(await readBody(request, 20, schema)))(
        post(body),
        undefined,
      ),
    );

  it("returns the parsed body, or says what is wrong with it", async () => {
    expect(await read('{"n":1}')).toEqual([200, { n: 1 }]);
    expect(await read("{")).toEqual([400, { error: "invalid_json" }]);
    expect(await read('{"n":"1"}')).toEqual([400, { error: "invalid_body" }]);
    expect(await read(`{"n":${"1".repeat(30)}}`)).toEqual([413, { error: "too_large" }]);
  });
});
