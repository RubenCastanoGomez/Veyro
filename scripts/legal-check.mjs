import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const failures = [];
const requiredFiles = [
  "app/(public)/privacy/page.tsx",
  "app/(public)/terms/page.tsx",
  "app/(public)/legal/page.tsx",
  "app/(public)/cookies/page.tsx",
  "app/(public)/driver-location/page.tsx",
  "src/config/legal.ts",
  "packages/domain/index.ts",
  "supabase/migrations/20260926093232_legal_privacy_readiness.sql",
  "docs/legal/README.md",
  "docs/legal/SUBPROCESSORS.md",
  "docs/legal/DPA_TEMPLATE.md",
  "docs/legal/DATA_RETENTION_POLICY.md",
  "docs/legal/DATA_SUBJECT_REQUEST_PROCEDURE.md",
  "docs/legal/APP_STORE_PRIVACY_DECLARATIONS.md",
  "docs/legal/PRODUCTION_LEGAL_CHECKLIST.md"
];

for (const file of requiredFiles) {
  if (!existsSync(join(root, file))) failures.push(`missing: ${file}`);
}

const projectText = [
  "src/config/legal.ts",
  "packages/domain/index.ts",
  "src/features/auth/actions.ts",
  "src/features/legal/legal-content.ts",
  "src/features/public-site/public-layout.tsx"
]
  .filter((file) => existsSync(join(root, file)))
  .map((file) => readFileSync(join(root, file), "utf8"))
  .join("\n");

if (projectText.includes("placeholder-2026-07")) {
  failures.push("placeholder legal document version remains");
}

for (const version of [
  "privacy",
  "terms",
  "cookies",
  "legalNotice",
  "driverLocationNotice"
]) {
  if (
    !new RegExp(`${version}: \\"20\\d{2}-\\d{2}-\\d{2}\\"`).test(projectText)
  ) {
    failures.push(`missing dated version: ${version}`);
  }
}

for (const route of ["/privacy", "/terms", "/cookies", "/legal"]) {
  if (!projectText.includes(`href=\"${route}\"`))
    failures.push(`missing public link: ${route}`);
}

if (!projectText.includes("LEGAL_CONFIG_COMPLETE")) {
  failures.push("legal configuration gate missing");
}

if (failures.length) {
  console.error("LEGAL CHECK: FAIL");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

const requiredEnvironment = [
  "NEXT_PUBLIC_LEGAL_OPERATOR_NAME",
  "NEXT_PUBLIC_LEGAL_OPERATOR_IDENTIFIER",
  "NEXT_PUBLIC_LEGAL_REGISTERED_ADDRESS",
  "NEXT_PUBLIC_LEGAL_CONTACT_EMAIL",
  "NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL",
  "NEXT_PUBLIC_LEGAL_COUNTRY"
];
const missingConfiguration = requiredEnvironment.filter(
  (name) => !process.env[name]?.trim()
);

if (missingConfiguration.length) {
  console.log(
    "LEGAL CHECK: CONFIGURATION REQUIRED BEFORE COMMERCIAL PRODUCTION"
  );
  for (const name of missingConfiguration) console.log(`- ${name}`);
  if (process.env.LEGAL_REQUIRE_COMPLETE === "true") process.exit(2);
} else {
  console.log("LEGAL CHECK: PASS");
}
