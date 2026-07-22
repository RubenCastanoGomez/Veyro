import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const repositoryRoot = new URL("../", import.meta.url);
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  {
    cwd: repositoryRoot,
    encoding: "utf8"
  }
)
  .split("\n")
  .filter(Boolean);

const trackedLocalEnvironmentFiles = execFileSync(
  "git",
  ["ls-files", ".env.local", "apps/mobile/.env.local"],
  {
    cwd: repositoryRoot,
    encoding: "utf8"
  }
).trim();

const violations = [];
const secretAssignment =
  /(?:TOMTOM_API_KEY|SUPABASE_SERVICE_ROLE_KEY|SMTP_PASSWORD|GMAIL_APP_PASSWORD|JWT_SECRET)\s*=\s*([^\s"'\x60]+)/g;
const privateKey = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;

function isPlaceholder(value) {
  const normalized = value.toLowerCase();

  return (
    /^[A-Z_]+[^A-Za-z0-9_][a-z]+$/.test(value) ||
    normalized === "" ||
    normalized.startsWith("$") ||
    normalized.startsWith("<") ||
    normalized === "..." ||
    normalized.includes("example") ||
    normalized.includes("placeholder") ||
    normalized.includes("your_") ||
    normalized.includes("your-") ||
    normalized.includes("process.env") ||
    normalized.includes("replace") ||
    normalized.includes("changeme")
  );
}

for (const file of files) {
  let contents;

  try {
    contents = readFileSync(new URL(file, repositoryRoot), "utf8");
  } catch {
    continue;
  }

  if (privateKey.test(contents)) {
    violations.push(`${file}: private key material`);
  }

  for (const match of contents.matchAll(secretAssignment)) {
    if (!isPlaceholder(match[1] ?? "")) {
      violations.push(`${file}: populated ${match[0]?.split("=")[0]?.trim()}`);
    }
  }
}

if (trackedLocalEnvironmentFiles) {
  violations.push("A local environment file is tracked by Git.");
}

if (violations.length > 0) {
  console.error("Secret scan failed:");

  for (const violation of violations) {
    console.error(`- ${violation}`);
  }

  process.exit(1);
}

console.log(`Secret scan passed for ${files.length} repository files.`);
