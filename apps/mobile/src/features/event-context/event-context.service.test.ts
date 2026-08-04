import type { SupabaseClient } from "@supabase/supabase-js";

import type { MobileEventMembership } from "@veyro/api-contracts";
import type { Database } from "@veyro/database-types";

import {
  deduplicateMemberships,
  fetchMobileMemberships,
  fetchMobileProfile,
  resolveInitialMembership
} from "./event-context.service";

type QueryResult = { data: unknown[]; error: null };

function queryBuilder(result: QueryResult) {
  const builder = {
    eq: jest.fn(),
    in: jest.fn(),
    maybeSingle: jest.fn(),
    select: jest.fn(),
    then: (
      resolve: (value: QueryResult) => unknown,
      reject?: (reason: unknown) => unknown
    ) => Promise.resolve(result).then(resolve, reject)
  };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.in.mockReturnValue(builder);
  return builder;
}

function membership(
  overrides: Partial<MobileEventMembership> = {}
): MobileEventMembership {
  return {
    endsAt: null,
    eventId: "11111111-1111-4111-8111-111111111111",
    eventName: "Event",
    eventStatus: "active",
    membershipId: "22222222-2222-4222-8222-222222222222",
    organizationId: "33333333-3333-4333-8333-333333333333",
    organizationName: "Organization",
    role: "client",
    startsAt: "2026-08-01T08:00:00.000Z",
    status: "active",
    timezone: "Europe/Madrid",
    ...overrides
  };
}

describe("mobile profile and event context service", () => {
  it("loads only the minimal profile fields", async () => {
    const profiles = queryBuilder({ data: [], error: null });
    profiles.maybeSingle.mockResolvedValue({
      data: {
        full_name: "Demo User",
        id: "44444444-4444-4444-8444-444444444444"
      },
      error: null
    });
    const client = {
      from: jest.fn(() => profiles)
    } as unknown as SupabaseClient<Database>;

    await expect(
      fetchMobileProfile(client, "44444444-4444-4444-8444-444444444444")
    ).resolves.toMatchObject({
      fullName: "Demo User",
      preferredLanguage: null
    });
    expect(profiles.select).toHaveBeenCalledWith("id, full_name");
  });

  it("returns only active RLS-visible event memberships", async () => {
    const memberships = queryBuilder({
      data: [
        {
          event_id: "11111111-1111-4111-8111-111111111111",
          id: "22222222-2222-4222-8222-222222222222",
          role: "driver",
          status: "active",
          user_id: "44444444-4444-4444-8444-444444444444"
        },
        {
          event_id: "99999999-9999-4999-8999-999999999999",
          id: "88888888-8888-4888-8888-888888888888",
          role: "coordinator",
          status: "active",
          user_id: "44444444-4444-4444-8444-444444444444"
        }
      ],
      error: null
    });
    const events = queryBuilder({
      data: [
        {
          ends_at: null,
          id: "11111111-1111-4111-8111-111111111111",
          name: "Visible Event",
          organization_id: "33333333-3333-4333-8333-333333333333",
          starts_at: "2026-08-01T08:00:00.000Z",
          status: "active",
          timezone: "Europe/Madrid"
        }
      ],
      error: null
    });
    const organizations = queryBuilder({
      data: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          name: "Visible Organization"
        }
      ],
      error: null
    });
    const client = {
      from: jest.fn((table: string) => {
        if (table === "event_memberships") return memberships;
        if (table === "events") return events;
        return organizations;
      })
    } as unknown as SupabaseClient<Database>;

    const result = await fetchMobileMemberships(
      client,
      "44444444-4444-4444-8444-444444444444"
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      eventName: "Visible Event",
      role: "driver"
    });
  });

  it("uses the established highest-role precedence per event", () => {
    const result = deduplicateMemberships([
      membership({ role: "client" }),
      membership({
        membershipId: "55555555-5555-4555-8555-555555555555",
        role: "driver"
      }),
      membership({
        membershipId: "66666666-6666-4666-8666-666666666666",
        role: "coordinator"
      })
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]?.role).toBe("coordinator");
  });

  it("auto-selects one event and validates persisted selections", () => {
    const first = membership();
    const second = membership({
      eventId: "77777777-7777-4777-8777-777777777777",
      membershipId: "88888888-8888-4888-8888-888888888888"
    });

    expect(resolveInitialMembership([first], null)).toBe(first);
    expect(resolveInitialMembership([first, second], second.eventId)).toBe(
      second
    );
    expect(
      resolveInitialMembership(
        [first, second],
        "99999999-9999-4999-8999-999999999999"
      )
    ).toBeNull();
  });
});
