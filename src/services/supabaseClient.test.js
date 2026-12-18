import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("rechecks a disabled Google provider on retry before redirecting", async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ external: { google: false } }))
    .mockResolvedValueOnce(Response.json({ external: { google: true } }));
  vi.stubGlobal("fetch", request);
  const { checkOAuthProvider } = await import("./supabaseClient");
  await expect(checkOAuthProvider("google", "Google")).rejects.toThrow("Use email and password");
  await expect(checkOAuthProvider("google", "Google")).resolves.toBeUndefined();
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[0][0].href).toBe("https://example.supabase.co/auth/v1/settings");
});

it("distinguishes a settings outage from a provider being disabled", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
  const { checkOAuthProvider } = await import("./supabaseClient");
  await expect(checkOAuthProvider("google", "Google")).rejects.toThrow("try again");
});
