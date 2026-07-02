import {
  createGmailTransporter,
  getGmailScriptConfig,
  loadLocalEnv,
  maskEmail,
  sanitizeEmailError
} from "./email-common.mjs";

loadLocalEnv();

function getArgValue(name) {
  const index = process.argv.indexOf(name);

  return index >= 0 ? process.argv[index + 1] : null;
}

const to = getArgValue("--to");
const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL_ENV === "production";

if (isProduction && process.argv.includes("--force") === false) {
  console.error("Refusing to send test email in production without --force.");
  process.exit(1);
}

if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error("Usage: pnpm email:test --to correo@example.com");
  process.exit(1);
}

const gmail = getGmailScriptConfig();

if (!gmail.config) {
  console.error(gmail.error);
  process.exit(1);
}

const appBaseUrl =
  process.env.APP_BASE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000";
const date = new Date().toISOString();
const environment = process.env.NODE_ENV || "development";
const text = `This is a Veyro transactional email test from ${environment}.
Date: ${date}
Base URL: ${appBaseUrl}

This email does not contain tokens or sensitive data.`;
const html = `<p>This is a <strong>Veyro transactional email test</strong> from ${environment}.</p><p>Date: ${date}</p><p>Base URL: ${appBaseUrl}</p><p>This email does not contain tokens or sensitive data.</p>`;

try {
  await createGmailTransporter(gmail.config).sendMail({
    from: gmail.config.from,
    html,
    replyTo: gmail.config.replyTo,
    subject: "Veyro email test",
    text,
    to
  });

  console.log(`Sent Veyro email test to ${maskEmail(to)}.`);
} catch (error) {
  console.error(`Email test failed: ${sanitizeEmailError(error)}`);
  process.exit(1);
}
