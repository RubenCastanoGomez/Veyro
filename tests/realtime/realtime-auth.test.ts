import { describe, expect, it, vi } from "vitest";

import { syncRealtimeAuth } from "@/components/realtime/realtime-auth";

describe("syncRealtimeAuth", () => {
  it("sets the current session token before realtime subscribes", async () => {
    const setAuth = vi.fn().mockResolvedValue(undefined);
    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: { access_token: "current-access-token" } },
          error: null
        })
      },
      realtime: { setAuth }
    };

    await expect(syncRealtimeAuth(client)).resolves.toBe(true);
    expect(setAuth).toHaveBeenCalledOnce();
    expect(setAuth).toHaveBeenCalledWith("current-access-token");
  });

  it("does not authenticate realtime without a valid session", async () => {
    const setAuth = vi.fn().mockResolvedValue(undefined);
    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: null },
          error: new Error("session unavailable")
        })
      },
      realtime: { setAuth }
    };

    await expect(syncRealtimeAuth(client)).resolves.toBe(false);
    expect(setAuth).not.toHaveBeenCalled();
  });
});
