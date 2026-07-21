import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const password = "Demo1234!";
const now = new Date();

function loadEnvFile(path) {
  if (!existsSync(path)) {
    return;
  }

  const content = readFileSync(path, "utf8");

  for (const line of content.split("\n")) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }

    const [key, ...valueParts] = trimmed.split("=");
    const value = valueParts.join("=").replace(/^["']|["']$/g, "");

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
  );
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

function demoId(index) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function minutesFromNow(minutes) {
  return new Date(now.getTime() + minutes * 60_000).toISOString();
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function assertNoError(result, label) {
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }

  return result.data;
}

async function findUserByEmail(email) {
  const { data, error } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000
  });

  if (error) {
    throw new Error(`listUsers: ${error.message}`);
  }

  return data.users.find((user) => user.email === email) ?? null;
}

async function ensureUser({ email, fullName, role }) {
  const existing = await findUserByEmail(email);

  if (existing) {
    await assertNoError(
      await supabase.auth.admin.updateUserById(existing.id, {
        email_confirm: true,
        password,
        user_metadata: { full_name: fullName, role }
      }),
      `update user ${email}`
    );

    return existing;
  }

  const data = await assertNoError(
    await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      password,
      user_metadata: { full_name: fullName, role }
    }),
    `create user ${email}`
  );

  return data.user;
}

async function upsert(table, rows, onConflict = "id") {
  if (rows.length === 0) {
    return;
  }

  await assertNoError(
    await supabase.from(table).upsert(rows, { onConflict }),
    `upsert ${table}`
  );
}

async function deleteWhereIn(table, column, values) {
  if (values.length === 0) {
    return;
  }

  await assertNoError(
    await supabase.from(table).delete().in(column, values),
    `delete ${table}`
  );
}

const coordinatorUser = {
  email: "coordinator@veyro-demo.local",
  fullName: "Demo Coordinator",
  role: "coordinator"
};
const multiEventUser = {
  email: "multi@veyro-demo.local",
  fullName: "Demo Multi Event",
  role: "client"
};
const noEventUser = {
  email: "noevent@veyro-demo.local",
  fullName: "Demo No Event",
  role: "client"
};
const disabledMembershipUser = {
  email: "disabled@veyro-demo.local",
  fullName: "Demo Disabled Membership",
  role: "client"
};
const clientUsers = Array.from({ length: 5 }, (_, index) => ({
  email: `client${index + 1}@veyro-demo.local`,
  fullName: `Demo Client ${index + 1}`,
  role: "client"
}));
const driverUsers = Array.from({ length: 15 }, (_, index) => ({
  email: `driver${String(index + 1).padStart(2, "0")}@veyro-demo.local`,
  fullName: `Demo Driver ${index + 1}`,
  role: "driver"
}));

const locationRows = [
  {
    id: demoId(400),
    name: "Hotel Mar Palma",
    address: "Passeig Mallorca, Palma",
    latitude: 39.5745,
    longitude: 2.6489,
    type: "hotel"
  },
  {
    id: demoId(401),
    name: "Hotel Portals Hills",
    address: "Carrer Segui, Portals Nous",
    latitude: 39.5334,
    longitude: 2.5689,
    type: "hotel"
  },
  {
    id: demoId(402),
    name: "Hotel Son Vida",
    address: "Carrer Raixa, Palma",
    latitude: 39.5894,
    longitude: 2.5896,
    type: "hotel"
  },
  {
    id: demoId(403),
    name: "Hotel Playa de Palma",
    address: "Avinguda Fra Joan Llabres, Palma",
    latitude: 39.5218,
    longitude: 2.7467,
    type: "hotel"
  },
  {
    id: demoId(404),
    name: "Palma Airport",
    address: "PMI Airport",
    latitude: 39.5517,
    longitude: 2.7388,
    type: "airport"
  },
  {
    id: demoId(405),
    name: "Mallorca Country Club",
    address: "Santa Ponca",
    latitude: 39.5081,
    longitude: 2.4816,
    type: "venue"
  },
  {
    id: demoId(406),
    name: "Standby Palma Center",
    address: "Avinguda Gabriel Roca",
    latitude: 39.5681,
    longitude: 2.6337,
    type: "standby"
  },
  {
    id: demoId(407),
    name: "Standby Airport Parking",
    address: "PMI Parking",
    latitude: 39.5497,
    longitude: 2.7302,
    type: "standby"
  }
];

const vehicleRows = Array.from({ length: 12 }, (_, index) => ({
  id: demoId(300 + index),
  plate: `DEMO${String(index + 1).padStart(3, "0")}`,
  make: index % 3 === 0 ? "Mercedes" : index % 3 === 1 ? "Cupra" : "BMW",
  model: index % 3 === 0 ? "V-Class" : index % 3 === 1 ? "Terramar" : "i7",
  capacity: index % 3 === 0 ? 7 : index % 3 === 1 ? 4 : 3,
  category: index % 3 === 2 ? "premium" : "standard",
  status: index === 11 ? "maintenance" : "assigned"
}));

const secondEventLocationRows = [
  {
    id: demoId(800),
    name: "Barcelona Launch Venue",
    address: "Avinguda Diagonal, Barcelona",
    latitude: 41.3874,
    longitude: 2.1686,
    type: "venue"
  },
  {
    id: demoId(801),
    name: "Barcelona Airport Standby",
    address: "BCN Airport",
    latitude: 41.2974,
    longitude: 2.0833,
    type: "standby"
  }
];

const secondEventVehicle = {
  capacity: 4,
  category: "standard",
  id: demoId(850),
  make: "Mercedes",
  model: "E-Class",
  plate: "MULTI001",
  status: "assigned"
};

function buildTransfers(clientIds, driverRows, vehicles) {
  const routePairs = [
    [locationRows[0].id, locationRows[4].id],
    [locationRows[4].id, locationRows[0].id],
    [locationRows[1].id, locationRows[5].id],
    [locationRows[5].id, locationRows[1].id],
    [locationRows[2].id, locationRows[4].id],
    [locationRows[4].id, locationRows[2].id],
    [locationRows[3].id, locationRows[5].id],
    [locationRows[5].id, locationRows[3].id]
  ];
  const statuses = [
    "completed",
    "completed",
    "completed",
    "completed",
    "completed",
    "completed",
    "assigned",
    "confirmed",
    "driver_en_route",
    "in_progress",
    "requested",
    "requested",
    "requested",
    "needs_attention",
    "cancelled",
    "completed",
    "completed",
    "completed",
    "assigned",
    "confirmed",
    "requested",
    "needs_attention",
    "requested",
    "no_show",
    "completed",
    "assigned",
    "requested",
    "completed",
    "needs_attention",
    "cancelled"
  ];

  return statuses.map((status, index) => {
    const assignmentType =
      status === "needs_attention" || status === "requested"
        ? null
        : index % 7 === 0
          ? "manual"
          : index % 4 === 1
            ? "chained"
            : "automatic";
    const assignedDriver = assignmentType ? driverRows[index % 12] : null;
    const assignedVehicle = assignedDriver
      ? vehicles.find(
          (vehicle) => vehicle.id === assignedDriver.assigned_vehicle_id
        )
      : null;
    const [origin, destination] = routePairs[index % routePairs.length];
    const pickupOffset = index < 10 ? -240 + index * 18 : index * 14;
    const isFlightRelated =
      origin === locationRows[4].id || destination === locationRows[4].id;
    const luggageCount = isFlightRelated ? (index % 4) + 1 : index % 3;
    const fitsStandardVehicle =
      index % 13 === 0 ? "no" : index % 7 === 0 ? "unsure" : "yes";
    const requiresCapacityReview =
      fitsStandardVehicle !== "yes" ||
      luggageCount > Math.max(4, (index % 5 === 0 ? 5 : (index % 3) + 1) * 2);

    return {
      airline: isFlightRelated
        ? index % 2 === 0
          ? "Eurowings"
          : "Vueling"
        : null,
      assigned_driver_id: assignedDriver?.id ?? null,
      assigned_vehicle_id: assignedVehicle?.id ?? null,
      assignment_type: assignmentType,
      client_id: clientIds[index % clientIds.length],
      created_at: minutesFromNow(pickupOffset - 25),
      destination_location_id: destination,
      estimated_arrival_at: assignmentType
        ? minutesFromNow(pickupOffset + 38)
        : null,
      estimated_pickup_at: assignmentType
        ? minutesFromNow(pickupOffset + (index % 6 === 0 ? 22 : 6))
        : null,
      fits_standard_vehicle: fitsStandardVehicle,
      flight_number: isFlightRelated
        ? `${index % 2 === 0 ? "EW" : "VY"}${2586 + index}`
        : null,
      flight_origin: isFlightRelated ? (index % 2 === 0 ? "DUS" : "BCN") : null,
      flight_scheduled_arrival: isFlightRelated
        ? minutesFromNow(pickupOffset - 35)
        : null,
      flight_terminal: isFlightRelated ? String((index % 4) + 1) : null,
      id: demoId(500 + index),
      is_flight_related: isFlightRelated,
      luggage_count: luggageCount,
      notes:
        status === "needs_attention"
          ? "Demo conflict: no automatic assignment available."
          : null,
      origin_location_id: origin,
      passenger_count: index % 5 === 0 ? 5 : (index % 3) + 1,
      passenger_reference: `Guest ${String(index + 1).padStart(2, "0")}`,
      priority:
        index % 11 === 0 ? "urgent" : index % 5 === 0 ? "vip" : "normal",
      reassignment_reason:
        status === "needs_attention"
          ? "No driver is available with fresh location and compatible vehicle."
          : null,
      requires_capacity_review: requiresCapacityReview,
      requested_pickup_at: minutesFromNow(pickupOffset),
      status,
      updated_at: minutesFromNow(pickupOffset + 5)
    };
  });
}

function buildTransferEvents(transfers, coordinatorId, driverUserIdByDriverId) {
  return transfers.flatMap((transfer) => {
    const events = [
      {
        actor_user_id: transfer.client_id,
        created_at: transfer.created_at,
        event_type: "transfer_created",
        metadata: { seed: true },
        transfer_id: transfer.id
      }
    ];

    if (transfer.assignment_type) {
      events.push(
        {
          actor_user_id: coordinatorId,
          created_at: new Date(
            new Date(transfer.created_at).getTime() + 2 * 60_000
          ).toISOString(),
          event_type: "assignment_started",
          metadata: { seed: true },
          transfer_id: transfer.id
        },
        {
          actor_user_id: coordinatorId,
          created_at: new Date(
            new Date(transfer.created_at).getTime() + 4 * 60_000
          ).toISOString(),
          event_type: "driver_assigned",
          metadata: {
            assignment_type: transfer.assignment_type,
            seed: true
          },
          transfer_id: transfer.id
        },
        {
          actor_user_id: coordinatorId,
          created_at: new Date(
            new Date(transfer.created_at).getTime() + 5 * 60_000
          ).toISOString(),
          event_type: "vehicle_assigned",
          metadata: {
            assignment_type: transfer.assignment_type,
            seed: true
          },
          transfer_id: transfer.id
        }
      );
    }

    if (transfer.status === "completed") {
      events.push({
        actor_user_id: transfer.assigned_driver_id
          ? driverUserIdByDriverId.get(transfer.assigned_driver_id)
          : null,
        created_at: transfer.updated_at,
        event_type: "transfer_completed",
        metadata: { seed: true },
        transfer_id: transfer.id
      });
    }

    if (transfer.status === "cancelled") {
      events.push({
        actor_user_id: coordinatorId,
        created_at: transfer.updated_at,
        event_type: "transfer_cancelled",
        metadata: { seed: true },
        transfer_id: transfer.id
      });
    }

    if (transfer.status === "needs_attention") {
      events.push({
        actor_user_id: coordinatorId,
        created_at: transfer.updated_at,
        event_type: "assignment_failed",
        metadata: {
          failureReason: transfer.reassignment_reason,
          seed: true
        },
        transfer_id: transfer.id
      });
    }

    if (transfer.assignment_type === "manual") {
      events.push({
        actor_user_id: coordinatorId,
        created_at: transfer.updated_at,
        event_type: "coordinator_intervention",
        metadata: { seed: true },
        transfer_id: transfer.id
      });
    }

    return events;
  });
}

async function main() {
  const coordinator = await ensureUser(coordinatorUser);
  const multiEvent = await ensureUser(multiEventUser);
  const noEvent = await ensureUser(noEventUser);
  const disabledMembership = await ensureUser(disabledMembershipUser);
  const clients = await Promise.all(clientUsers.map(ensureUser));
  const driverAuthUsers = await Promise.all(driverUsers.map(ensureUser));
  const organizationId = demoId(1);
  const eventId = demoId(2);
  const secondEventId = demoId(3);
  const inactiveEventId = demoId(4);

  await upsert("organizations", [
    {
      id: organizationId,
      name: "Veyro Demo Org",
      slug: "veyro-demo-org"
    }
  ]);
  await upsert("profiles", [
    {
      full_name: coordinatorUser.fullName,
      id: coordinator.id,
      organization_id: organizationId,
      role: "coordinator"
    },
    {
      full_name: multiEventUser.fullName,
      id: multiEvent.id,
      organization_id: organizationId,
      role: "client"
    },
    {
      full_name: noEventUser.fullName,
      id: noEvent.id,
      organization_id: organizationId,
      role: "client"
    },
    {
      full_name: disabledMembershipUser.fullName,
      id: disabledMembership.id,
      organization_id: organizationId,
      role: "client"
    },
    ...clients.map((client, index) => ({
      full_name: clientUsers[index].fullName,
      id: client.id,
      organization_id: organizationId,
      role: "client"
    })),
    ...driverAuthUsers.map((driver, index) => ({
      full_name: driverUsers[index].fullName,
      id: driver.id,
      organization_id: organizationId,
      role: "driver"
    }))
  ]);
  await upsert("events", [
    {
      created_by: coordinator.id,
      ends_at: minutesFromNow(60 * 24 * 5),
      id: eventId,
      name: "Mallorca ATP 250 Championship",
      organization_id: organizationId,
      slug: "mallorca-atp-250-championship",
      starts_at: minutesFromNow(-60),
      status: "active",
      timezone: "Europe/Madrid"
    },
    {
      created_by: coordinator.id,
      ends_at: minutesFromNow(60 * 24 * 21),
      id: secondEventId,
      name: "Corporate Launch Barcelona",
      organization_id: organizationId,
      slug: "corporate-launch-barcelona",
      starts_at: minutesFromNow(60 * 24 * 14),
      status: "active",
      timezone: "Europe/Madrid"
    },
    {
      created_by: coordinator.id,
      ends_at: minutesFromNow(-60 * 24 * 3),
      id: inactiveEventId,
      name: "Archived Test Event",
      organization_id: organizationId,
      slug: "archived-test-event",
      starts_at: minutesFromNow(-60 * 24 * 10),
      status: "archived",
      timezone: "Europe/Madrid"
    }
  ]);
  await upsert(
    "event_memberships",
    [
      {
        event_id: eventId,
        role: "coordinator",
        status: "active",
        user_id: coordinator.id
      },
      {
        event_id: eventId,
        role: "coordinator",
        status: "active",
        user_id: multiEvent.id
      },
      {
        event_id: secondEventId,
        role: "driver",
        status: "active",
        user_id: multiEvent.id
      },
      {
        event_id: eventId,
        role: "client",
        status: "disabled",
        user_id: disabledMembership.id
      },
      {
        event_id: inactiveEventId,
        role: "client",
        status: "active",
        user_id: disabledMembership.id
      },
      ...clients.map((client) => ({
        event_id: eventId,
        role: "client",
        status: "active",
        user_id: client.id
      })),
      ...driverAuthUsers.map((driver) => ({
        event_id: eventId,
        role: "driver",
        status: "active",
        user_id: driver.id
      }))
    ],
    "event_id,user_id,role"
  );

  const pendingDriverInviteToken = "demo-driver-pending-token";
  const expiredDriverInviteToken = "demo-driver-expired-token";
  const revokedDriverInviteToken = "demo-driver-revoked-token";
  const acceptedDriverInviteToken = "demo-driver-accepted-token";
  const activeClientJoinToken = "demo-client-join-token";
  const revokedClientJoinToken = "demo-client-revoked-token";

  await deleteWhereIn("event_invitations", "event_id", [
    eventId,
    secondEventId,
    inactiveEventId
  ]);
  await deleteWhereIn("event_access_links", "event_id", [
    eventId,
    secondEventId,
    inactiveEventId
  ]);
  await upsert("event_invitations", [
    {
      accepted_at: null,
      accepted_by: null,
      email: "pending-driver@veyro-demo.local",
      email_delivery_error: null,
      email_delivery_status: "not_configured",
      event_id: eventId,
      expires_at: minutesFromNow(60 * 48),
      id: demoId(900),
      invited_by: coordinator.id,
      last_sent_at: null,
      metadata: {
        assignedVehicleId: null,
        internalCode: "PENDING-DRV",
        notes: "Pending seed invitation.",
        phone: "+34600000900",
        preferredName: "Pending Driver",
        shiftEndsAt: null,
        shiftStartedAt: null,
        standbyFrequencyMinutes: null,
        standbyInstructions: "Report to the airport standby desk.",
        standbyLocationId: locationRows[7].id,
        standbyMode: "general_availability",
        standbyRouteDescription: null,
        status: "off_shift"
      },
      normalized_email: "pending-driver@veyro-demo.local",
      organization_id: organizationId,
      preferred_locale: "en",
      resend_count: 0,
      revoked_at: null,
      role: "driver",
      status: "pending",
      token_hash: hashToken(pendingDriverInviteToken)
    },
    {
      accepted_at: minutesFromNow(-60),
      accepted_by: driverAuthUsers[0].id,
      email: driverUsers[0].email,
      email_delivery_error: null,
      email_delivery_status: "sent",
      event_id: eventId,
      expires_at: minutesFromNow(60 * 24),
      id: demoId(901),
      invited_by: coordinator.id,
      last_sent_at: minutesFromNow(-120),
      metadata: { preferredName: driverUsers[0].fullName, status: "available" },
      normalized_email: driverUsers[0].email,
      organization_id: organizationId,
      preferred_locale: "en",
      resend_count: 0,
      revoked_at: null,
      role: "driver",
      status: "accepted",
      token_hash: hashToken(acceptedDriverInviteToken)
    },
    {
      accepted_at: null,
      accepted_by: null,
      email: "expired-driver@veyro-demo.local",
      email_delivery_error: null,
      email_delivery_status: "failed",
      event_id: eventId,
      expires_at: minutesFromNow(-60),
      id: demoId(902),
      invited_by: coordinator.id,
      last_sent_at: minutesFromNow(-60 * 72),
      metadata: { preferredName: "Expired Driver", status: "off_shift" },
      normalized_email: "expired-driver@veyro-demo.local",
      organization_id: organizationId,
      preferred_locale: "en",
      resend_count: 1,
      revoked_at: null,
      role: "driver",
      status: "expired",
      token_hash: hashToken(expiredDriverInviteToken)
    },
    {
      accepted_at: null,
      accepted_by: null,
      email: "revoked-driver@veyro-demo.local",
      email_delivery_error: null,
      email_delivery_status: "not_configured",
      event_id: eventId,
      expires_at: minutesFromNow(60 * 24),
      id: demoId(903),
      invited_by: coordinator.id,
      last_sent_at: minutesFromNow(-30),
      metadata: { preferredName: "Revoked Driver", status: "off_shift" },
      normalized_email: "revoked-driver@veyro-demo.local",
      organization_id: organizationId,
      preferred_locale: "es",
      resend_count: 0,
      revoked_at: minutesFromNow(-10),
      role: "driver",
      status: "revoked",
      token_hash: hashToken(revokedDriverInviteToken)
    }
  ]);
  await upsert("event_access_links", [
    {
      created_by: coordinator.id,
      event_id: eventId,
      expires_at: minutesFromNow(60 * 24 * 7),
      id: demoId(920),
      max_uses: null,
      organization_id: organizationId,
      revoked_at: null,
      role: "client",
      status: "active",
      token_hash: hashToken(activeClientJoinToken),
      use_count: 0
    },
    {
      created_by: coordinator.id,
      event_id: eventId,
      expires_at: minutesFromNow(60 * 24 * 7),
      id: demoId(921),
      max_uses: null,
      organization_id: organizationId,
      revoked_at: minutesFromNow(-15),
      role: "client",
      status: "revoked",
      token_hash: hashToken(revokedClientJoinToken),
      use_count: 0
    }
  ]);

  await upsert(
    "event_locations",
    locationRows.map((location) => ({
      ...location,
      city: "Palma",
      country: "Spain",
      country_code: "ES",
      event_id: eventId,
      formatted_address: location.address,
      geocoding_provider: "seed",
      instructions: `Demo ${location.type} instructions.`,
      is_active: true,
      marker_adjusted: false,
      place_id: `seed:${location.id}`,
      postal_code: null,
      region: "Illes Balears"
    }))
  );
  await upsert(
    "event_locations",
    secondEventLocationRows.map((location) => ({
      ...location,
      city: "Barcelona",
      country: "Spain",
      country_code: "ES",
      event_id: secondEventId,
      formatted_address: location.address,
      geocoding_provider: "seed",
      instructions: `Demo ${location.type} instructions.`,
      is_active: true,
      marker_adjusted: false,
      place_id: `seed:${location.id}`,
      postal_code: null,
      region: "Catalonia"
    }))
  );
  await upsert(
    "vehicles",
    vehicleRows.map((vehicle) => ({
      ...vehicle,
      current_driver_id: null,
      event_id: eventId
    }))
  );
  await upsert("vehicles", [
    {
      ...secondEventVehicle,
      current_driver_id: null,
      event_id: secondEventId
    }
  ]);

  const driverRows = driverAuthUsers.map((driver, index) => ({
    active_incident_id: null,
    assigned_vehicle_id: index < 12 ? vehicleRows[index].id : null,
    event_id: eventId,
    id: demoId(200 + index),
    last_known_latitude: index < 13 ? 39.54 + index * 0.004 : null,
    last_known_longitude: index < 13 ? 2.56 + index * 0.011 : null,
    last_location_updated_at:
      index < 10 ? minutesFromNow(-5) : index < 13 ? minutesFromNow(-45) : null,
    shift_ends_at: index > 12 ? minutesFromNow(-60) : null,
    shift_started_at: minutesFromNow(index > 12 ? -8 * 60 : -90),
    standby_frequency_minutes: index % 5 === 0 ? 15 : null,
    standby_instructions:
      index % 5 === 0
        ? "Maintain shuttle loop and report passenger load before each departure."
        : index % 4 === 0
          ? "Wait for assigned pickup and keep location sharing active."
          : "Stay available at the standby point.",
    standby_location_id:
      index % 2 === 0 ? locationRows[6].id : locationRows[7].id,
    standby_mode:
      index % 5 === 0
        ? "shuttle_rotation"
        : index % 4 === 0
          ? "scheduled_pickup"
          : "general_availability",
    standby_route_description:
      index % 5 === 0
        ? "Hotel shuttle loop to Mallorca Country Club"
        : index % 4 === 0
          ? "Wait for scheduled transfer pickup"
          : null,
    status:
      index === 10
        ? "reserved"
        : index === 11
          ? "transporting"
          : index === 12
            ? "incident"
            : index > 12
              ? "off_shift"
              : index % 3 === 0
                ? "standby"
                : "available",
    user_id: driver.id
  }));
  const multiEventDriverRow = {
    active_incident_id: null,
    assigned_vehicle_id: secondEventVehicle.id,
    event_id: secondEventId,
    id: demoId(860),
    last_known_latitude: 41.3874,
    last_known_longitude: 2.1686,
    last_location_updated_at: minutesFromNow(-5),
    shift_ends_at: null,
    shift_started_at: minutesFromNow(-30),
    standby_frequency_minutes: null,
    standby_instructions: "Stay available for the Barcelona launch operation.",
    standby_location_id: secondEventLocationRows[1].id,
    standby_mode: "general_availability",
    standby_route_description: null,
    status: "available",
    user_id: multiEvent.id
  };

  await upsert("drivers", [...driverRows, multiEventDriverRow]);
  const seededDrivers = [...driverRows, multiEventDriverRow];
  await deleteWhereIn(
    "driver_shifts",
    "driver_id",
    seededDrivers.map((driver) => driver.id)
  );
  await upsert(
    "driver_shifts",
    seededDrivers.map((driver, index) => {
      const active = !["off_shift", "offline"].includes(driver.status);
      const endedAt = active ? null : driver.shift_ends_at;

      return {
        driver_id: driver.id,
        duration_seconds:
          endedAt === null
            ? null
            : Math.max(
                0,
                Math.floor(
                  (new Date(endedAt).getTime() -
                    new Date(driver.shift_started_at).getTime()) /
                    1000
                )
              ),
        ended_at: endedAt,
        ended_location_latitude: active ? null : driver.last_known_latitude,
        ended_location_longitude: active ? null : driver.last_known_longitude,
        event_id: driver.event_id,
        id: demoId(940 + index),
        started_at: driver.shift_started_at,
        started_location_latitude: driver.last_known_latitude,
        started_location_longitude: driver.last_known_longitude,
        status: active ? "active" : "completed",
        user_id: driver.user_id
      };
    })
  );
  await assertNoError(
    await supabase
      .from("vehicles")
      .update({
        current_driver_id: multiEventDriverRow.id,
        status: "assigned"
      })
      .eq("id", secondEventVehicle.id),
    "update second event vehicle driver"
  );
  await Promise.all(
    driverRows.slice(0, 12).map((driver, index) =>
      assertNoError(
        supabase
          .from("vehicles")
          .update({
            current_driver_id: driver.id,
            status: index === 11 ? "in_service" : vehicleRows[index].status
          })
          .eq("id", driver.assigned_vehicle_id),
        `update vehicle driver ${index + 1}`
      )
    )
  );

  const transferRows = buildTransfers(
    clients.map((client) => client.id),
    driverRows,
    vehicleRows
  ).map((transfer) => ({
    ...transfer,
    event_id: eventId
  }));
  const transferIds = transferRows.map((transfer) => transfer.id);

  await deleteWhereIn("transfer_events", "transfer_id", transferIds);
  await deleteWhereIn(
    "transfer_assignment_attempts",
    "transfer_id",
    transferIds
  );
  await deleteWhereIn("incidents", "event_id", [eventId]);
  await deleteWhereIn(
    "driver_vehicle_assignments",
    "driver_id",
    driverRows.map((driver) => driver.id)
  );
  await upsert("transfers", transferRows);
  await upsert(
    "driver_vehicle_assignments",
    driverRows
      .filter((driver) => driver.assigned_vehicle_id)
      .map((driver) => ({
        assigned_by: coordinator.id,
        driver_id: driver.id,
        event_id: eventId,
        vehicle_id: driver.assigned_vehicle_id
      }))
  );
  await upsert(
    "driver_locations",
    driverRows
      .filter(
        (driver) =>
          driver.last_known_latitude !== null &&
          driver.last_known_longitude !== null
      )
      .map((driver) => ({
        accuracy_meters: 18,
        driver_id: driver.id,
        event_id: eventId,
        latitude: driver.last_known_latitude,
        longitude: driver.last_known_longitude,
        recorded_at: driver.last_location_updated_at
      })),
    "event_id,driver_id"
  );
  await upsert(
    "transfer_events",
    buildTransferEvents(
      transferRows,
      coordinator.id,
      new Map(driverRows.map((driver) => [driver.id, driver.user_id]))
    )
  );
  await upsert(
    "transfer_assignment_attempts",
    transferRows
      .filter(
        (transfer) =>
          transfer.assignment_type || transfer.status === "needs_attention"
      )
      .map((transfer) => ({
        candidate_driver_id: transfer.assigned_driver_id,
        candidate_vehicle_id: transfer.assigned_vehicle_id,
        failure_reason:
          transfer.status === "needs_attention"
            ? transfer.reassignment_reason
            : null,
        metadata: {
          seed: true,
          source: transfer.assignment_type ?? "failed"
        },
        score: transfer.assignment_type ? 12 : null,
        status: transfer.status === "needs_attention" ? "failed" : "confirmed",
        transfer_id: transfer.id
      }))
  );

  const incidentRows = [
    {
      description:
        "Driver reported a vehicle warning light during demo service.",
      driver_id: driverRows[12].id,
      event_id: eventId,
      id: demoId(600),
      status: "open",
      transfer_id: transferRows[9].id,
      type: "vehicle_issue"
    },
    {
      description: "VIP service has delay risk due to stale driver location.",
      driver_id: driverRows[10].id,
      event_id: eventId,
      id: demoId(601),
      status: "under_review",
      transfer_id: transferRows[13].id,
      type: "delay"
    }
  ];

  await upsert("incidents", incidentRows);
  await assertNoError(
    await supabase
      .from("drivers")
      .update({ active_incident_id: incidentRows[0].id, status: "incident" })
      .eq("id", driverRows[12].id),
    "mark incident driver"
  );

  console.log("Demo seed completed.");
  console.log(`Event ID: ${eventId}`);
  console.log("Demo password for all users: Demo1234!");
  console.log(`Coordinator: ${coordinatorUser.email}`);
  console.log(`Client: ${clientUsers[0].email}`);
  console.log(`Driver: ${driverUsers[0].email}`);
  console.log(`Pending driver invite token: ${pendingDriverInviteToken}`);
  console.log(`Client join token: ${activeClientJoinToken}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
