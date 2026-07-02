import { readFileSync, existsSync } from "node:fs";

import nodemailer from "nodemailer";

export const gmailHost = "smtp.gmail.com";
export const gmailPort = 465;
export const gmailSecure = true;

function unquote(value) {
  const trimmed = value.trim();

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

export function loadLocalEnv() {
  for (const file of [".env", ".env.local"]) {
    if (!existsSync(file)) {
      continue;
    }

    const contents = readFileSync(file, "utf8");

    for (const line of contents.split(/\r?\n/)) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
        continue;
      }

      const [key, ...rest] = trimmed.split("=");
      process.env[key] ??= unquote(rest.join("="));
    }
  }
}

export function maskEmail(email) {
  const normalized = email.trim().toLowerCase();
  const [localPart = "", domain = ""] = normalized.split("@");

  if (!domain) {
    return "not configured";
  }

  return `${localPart.slice(0, 2)}${"•".repeat(Math.max(2, localPart.length - 3))}${localPart.length > 4 ? localPart.slice(-1) : ""}@${domain}`;
}

export function getGmailScriptConfig() {
  const missing = [
    ["EMAIL_FROM_ADDRESS", process.env.EMAIL_FROM_ADDRESS],
    ["GMAIL_SMTP_APP_PASSWORD", process.env.GMAIL_SMTP_APP_PASSWORD],
    ["GMAIL_SMTP_USER", process.env.GMAIL_SMTP_USER]
  ]
    .filter(([, value]) => !value || !value.trim())
    .map(([name]) => name);

  if (process.env.EMAIL_PROVIDER !== "gmail") {
    missing.unshift("EMAIL_PROVIDER=gmail");
  }

  if (missing.length > 0) {
    return {
      error: `Email provider is not configured. Missing: ${missing.join(", ")}.`
    };
  }

  return {
    config: {
      from: `"${(process.env.EMAIL_FROM_NAME || "Veyro").replace(/"/g, "'")}" <${process.env.EMAIL_FROM_ADDRESS}>`,
      pass: process.env.GMAIL_SMTP_APP_PASSWORD,
      replyTo: process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM_ADDRESS,
      user: process.env.GMAIL_SMTP_USER
    }
  };
}

export function createGmailTransporter(config) {
  return nodemailer.createTransport({
    auth: {
      pass: config.pass,
      user: config.user
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    host: gmailHost,
    port: gmailPort,
    secure: gmailSecure
  });
}

export function sanitizeEmailError(error) {
  const code = error && typeof error === "object" ? error.code : null;
  const responseCode =
    error && typeof error === "object" ? error.responseCode : null;

  if (code === "EAUTH" || responseCode === 535) {
    return "Email provider authentication failed.";
  }

  if (code === "ETIMEDOUT" || code === "ECONNECTION") {
    return "Email provider connection failed.";
  }

  return responseCode
    ? `Email provider returned ${responseCode}.`
    : "Email provider request failed.";
}
