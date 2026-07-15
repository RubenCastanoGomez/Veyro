import fs from "node:fs";
import path from "node:path";

if (process.env.CI) {
  console.error("routing:verify is a manual command and cannot run in CI.");
  process.exit(1);
}

function readLocalEnvironment() {
  const environmentPath = path.join(process.cwd(), ".env.local");

  if (!fs.existsSync(environmentPath)) {
    return new Map();
  }

  return new Map(
    fs
      .readFileSync(environmentPath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const separator = line.indexOf("=");
        const key = line.slice(0, separator).trim();
        const value = line
          .slice(separator + 1)
          .trim()
          .replace(/^['"]|['"]$/g, "");
        return [key, value];
      })
  );
}

const localEnvironment = readLocalEnvironment();
const apiKey =
  process.env.TOMTOM_ROUTING_API_KEY ??
  localEnvironment.get("TOMTOM_ROUTING_API_KEY") ??
  "";
const baseUrl =
  process.env.TOMTOM_ROUTING_API_URL ??
  localEnvironment.get("TOMTOM_ROUTING_API_URL") ??
  "https://api.tomtom.com/routing/1";

if (!apiKey) {
  console.error("TomTom routing is not configured in .env.local.");
  process.exit(1);
}

const url = new URL(
  `${baseUrl.replace(/\/$/, "")}/calculateRoute/39.57,2.65:39.5517,2.7388/json`
);
url.searchParams.set("key", apiKey);
url.searchParams.set("traffic", "true");
url.searchParams.set("travelMode", "car");
url.searchParams.set("routeType", "fastest");
url.searchParams.set("computeTravelTimeFor", "all");
url.searchParams.set("departAt", "now");

try {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000)
  });

  if (!response.ok) {
    console.error(`TomTom verification failed with status ${response.status}.`);
    process.exit(1);
  }

  const payload = await response.json();
  const summary = payload.routes?.[0]?.summary;

  if (
    !Number.isFinite(summary?.lengthInMeters) ||
    !Number.isFinite(summary?.travelTimeInSeconds)
  ) {
    console.error("TomTom verification returned an invalid route.");
    process.exit(1);
  }

  const durationSeconds = summary.travelTimeInSeconds;
  const noTrafficSeconds = summary.noTrafficTravelTimeInSeconds;
  const trafficDelaySeconds = summary.trafficDelayInSeconds ?? 0;
  const arrivalAt = new Date(Date.now() + durationSeconds * 1000);

  console.log("Provider: tomtom");
  console.log(`Distance: ${(summary.lengthInMeters / 1000).toFixed(1)} km`);
  console.log(`Duration with traffic: ${Math.ceil(durationSeconds / 60)} min`);
  console.log(
    `Duration without traffic: ${Number.isFinite(noTrafficSeconds) ? `${Math.ceil(noTrafficSeconds / 60)} min` : "not returned"}`
  );
  console.log(
    `Traffic delay: ${Math.max(0, Math.ceil(trafficDelaySeconds / 60))} min`
  );
  console.log(`Estimated arrival: ${arrivalAt.toISOString()}`);
} catch {
  console.error("TomTom verification failed because routing is unavailable.");
  process.exit(1);
}
