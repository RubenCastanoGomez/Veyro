import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";

import { getServerEnv } from "@/config/env";
import type { Locale } from "@/i18n/config";
import { maskEmail } from "@/lib/security/tokens";

export type EmailDeliveryStatus =
  "failed" | "not_configured" | "pending" | "sent";

export type EmailDeliveryResult = {
  error?: string;
  provider?: "gmail" | "none" | "resend";
  providerMessageId?: string;
  status: EmailDeliveryStatus;
};

type TransactionalEmail = {
  html: string;
  subject: string;
  text: string;
  to: string;
};

export type EmailTransportVerification = {
  error?: string;
  host: string;
  port: number;
  provider: "gmail";
  secure: boolean;
  status: "failed" | "not_configured" | "verified";
  user: string;
};

const gmailHost = "smtp.gmail.com";
const gmailPort = 465;
const gmailSecure = true;

let gmailTransporter: nodemailer.Transporter<SMTPTransport.SentMessageInfo> | null =
  null;

function normalizeHeaderValue(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function requiredMissingEntries(
  entries: Array<[name: string, value: string | undefined]>
) {
  return entries
    .filter(([, value]) => !value || !value.trim())
    .map(([name]) => name);
}

function formatFromAddress({
  address,
  name
}: {
  address: string;
  name: string;
}) {
  const safeName = normalizeHeaderValue(name || "Veyro");
  return `"${safeName.replace(/"/g, "'")}" <${address}>`;
}

export function getEmailSenderIdentity() {
  const env = getServerEnv();
  const from =
    env.EMAIL_FROM ||
    (env.EMAIL_FROM_ADDRESS
      ? formatFromAddress({
          address: env.EMAIL_FROM_ADDRESS,
          name: env.EMAIL_FROM_NAME ?? "Veyro"
        })
      : "");

  return {
    from,
    replyTo: env.EMAIL_REPLY_TO?.trim() || env.EMAIL_FROM_ADDRESS || undefined
  };
}

function getGmailConfig() {
  const env = getServerEnv();
  const missing = requiredMissingEntries([
    ["APP_BASE_URL", env.APP_BASE_URL ?? env.NEXT_PUBLIC_APP_URL],
    ["EMAIL_FROM_ADDRESS", env.EMAIL_FROM_ADDRESS],
    ["GMAIL_SMTP_APP_PASSWORD", env.GMAIL_SMTP_APP_PASSWORD],
    ["GMAIL_SMTP_USER", env.GMAIL_SMTP_USER]
  ]);

  if (missing.length > 0) {
    return {
      error: `Email provider is not configured. Missing: ${missing.join(", ")}.`,
      missing
    };
  }

  return {
    config: {
      from: getEmailSenderIdentity().from,
      pass: env.GMAIL_SMTP_APP_PASSWORD!,
      replyTo: getEmailSenderIdentity().replyTo ?? env.EMAIL_FROM_ADDRESS!,
      user: env.GMAIL_SMTP_USER!
    }
  };
}

function getGmailTransporter() {
  const gmail = getGmailConfig();

  if (!gmail.config) {
    return gmail;
  }

  gmailTransporter ??= nodemailer.createTransport({
    auth: {
      pass: gmail.config.pass,
      user: gmail.config.user
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    host: gmailHost,
    port: gmailPort,
    secure: gmailSecure
  });

  return {
    config: gmail.config,
    transporter: gmailTransporter
  };
}

function sanitizeEmailError(error: unknown) {
  if (!error || typeof error !== "object") {
    return "Email provider request failed.";
  }

  const code =
    "code" in error && typeof error.code === "string" ? error.code : null;
  const responseCode =
    "responseCode" in error && typeof error.responseCode === "number"
      ? error.responseCode
      : null;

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

async function sendWithGmail({
  html,
  subject,
  text,
  to
}: TransactionalEmail): Promise<EmailDeliveryResult> {
  const gmail = getGmailTransporter();

  if (!("transporter" in gmail)) {
    return {
      error: gmail.error,
      provider: "gmail",
      status: "not_configured"
    };
  }

  try {
    const info = await gmail.transporter.sendMail({
      from: gmail.config.from,
      html,
      replyTo: gmail.config.replyTo,
      subject: normalizeHeaderValue(subject),
      text,
      to: normalizeHeaderValue(to)
    });

    if (process.env.NODE_ENV !== "production") {
      console.info("[email] transactional email sent", {
        provider: "gmail",
        recipient: maskEmail(to),
        status: "sent"
      });
    }

    return {
      provider: "gmail",
      providerMessageId:
        typeof info.messageId === "string" ? info.messageId : undefined,
      status: "sent"
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[email] transactional email failed", {
        provider: "gmail",
        recipient: maskEmail(to),
        status: "failed"
      });
    }

    return {
      error: sanitizeEmailError(error),
      provider: "gmail",
      status: "failed"
    };
  }
}

async function sendWithResend({
  html,
  subject,
  text,
  to
}: TransactionalEmail): Promise<EmailDeliveryResult> {
  const env = getServerEnv();
  const sender = getEmailSenderIdentity();

  if (!env.RESEND_API_KEY || !sender.from) {
    return {
      error: "Email provider is missing required configuration.",
      provider: "resend",
      status: "failed"
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      body: JSON.stringify({
        from: sender.from,
        html,
        reply_to: sender.replyTo,
        subject: normalizeHeaderValue(subject),
        text,
        to: normalizeHeaderValue(to)
      }),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      method: "POST"
    });

    if (!response.ok) {
      return {
        error: `Email provider returned ${response.status}.`,
        provider: "resend",
        status: "failed"
      };
    }

    return { provider: "resend", status: "sent" };
  } catch {
    return {
      error: "Email provider request failed.",
      provider: "resend",
      status: "failed"
    };
  }
}

export async function verifyEmailTransport(): Promise<EmailTransportVerification> {
  const gmail = getGmailTransporter();

  if (!("transporter" in gmail)) {
    return {
      error: gmail.error,
      host: gmailHost,
      port: gmailPort,
      provider: "gmail",
      secure: gmailSecure,
      status: "not_configured",
      user: "not configured"
    };
  }

  try {
    await gmail.transporter.verify();

    return {
      host: gmailHost,
      port: gmailPort,
      provider: "gmail",
      secure: gmailSecure,
      status: "verified",
      user: maskEmail(gmail.config.user)
    };
  } catch (error) {
    return {
      error: sanitizeEmailError(error),
      host: gmailHost,
      port: gmailPort,
      provider: "gmail",
      secure: gmailSecure,
      status: "failed",
      user: maskEmail(gmail.config.user)
    };
  }
}

export async function sendTransactionalEmail(
  email: TransactionalEmail
): Promise<EmailDeliveryResult> {
  const env = getServerEnv();

  if (env.EMAIL_PROVIDER === "gmail") {
    return sendWithGmail(email);
  }

  if (env.EMAIL_PROVIDER === "resend") {
    return sendWithResend(email);
  }

  return { provider: "none", status: "not_configured" };
}

function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function renderVeyroEmailLayout({
  buttonLabel,
  body,
  footer,
  title,
  url
}: {
  body: string;
  buttonLabel: string;
  footer: string;
  title: string;
  url: string;
}) {
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body);
  const safeFooter = escapeHtml(footer);
  const safeButton = escapeHtml(buttonLabel);
  const safeUrl = escapeHtml(url);

  return `<!doctype html>
<html>
  <body style="margin:0;background:#f4f7fb;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7fb;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dbe3ef;border-radius:24px;overflow:hidden;">
            <tr>
              <td style="padding:28px 28px 12px;font-size:22px;font-weight:700;letter-spacing:0;color:#0f172a;">Veyro</td>
            </tr>
            <tr>
              <td style="padding:0 28px 12px;">
                <h1 style="margin:0;color:#0f172a;font-size:24px;line-height:1.25;">${safeTitle}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 24px;color:#475569;font-size:16px;line-height:1.6;">${safeBody}</td>
            </tr>
            <tr>
              <td style="padding:0 28px 24px;">
                <a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;border-radius:999px;padding:13px 20px;">${safeButton}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 24px;color:#64748b;font-size:13px;line-height:1.5;">
                <div style="margin-bottom:8px;">${safeUrl}</div>
                <div>${safeFooter}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildDriverInvitationEmail({
  acceptUrl,
  eventName,
  expiresAt,
  invitedName,
  inviterName,
  locale,
  organizationName
}: {
  acceptUrl: string;
  eventName: string;
  expiresAt: string;
  invitedName: string;
  inviterName: string;
  locale: Locale;
  organizationName: string;
}) {
  const isSpanish = locale === "es";
  const expiry = formatDate(expiresAt, locale);
  const safeEventName = normalizeHeaderValue(eventName);
  const role = isSpanish ? "conductor" : "driver";
  const subject = isSpanish
    ? `Invitación para conducir en ${safeEventName}`
    : `Invitation to drive at ${safeEventName}`;
  const greeting = invitedName.trim()
    ? isSpanish
      ? `Hola ${invitedName},`
      : `Hi ${invitedName},`
    : isSpanish
      ? "Hola,"
      : "Hi,";
  const body = isSpanish
    ? `${greeting} ${inviterName} te ha invitado a participar como ${role} en ${eventName} (${organizationName}). El enlace caduca el ${expiry}.`
    : `${greeting} ${inviterName} invited you to join ${eventName} (${organizationName}) as a ${role}. This link expires on ${expiry}.`;
  const security = isSpanish
    ? "Si no esperabas esta invitación, ignora este correo. Por seguridad, no reenvíes este enlace."
    : "If you were not expecting this invitation, you can ignore this email. For security, do not forward this link.";
  const buttonLabel = isSpanish ? "Aceptar invitación" : "Accept invitation";

  return {
    html: renderVeyroEmailLayout({
      body,
      buttonLabel,
      footer: security,
      title: subject,
      url: acceptUrl
    }),
    subject,
    text: `${body}\n\n${buttonLabel}: ${acceptUrl}\n\n${security}`
  };
}

export function buildClientAccessEmail({
  accessUrl,
  eventName,
  locale,
  organizationName
}: {
  accessUrl: string;
  eventName: string;
  locale: Locale;
  organizationName: string;
}) {
  const isSpanish = locale === "es";
  const safeEventName = normalizeHeaderValue(eventName);
  const subject = isSpanish
    ? `Acceso a ${safeEventName}`
    : `Access to ${safeEventName}`;
  const body = isSpanish
    ? `Usa este enlace para acceder como cliente a ${eventName} (${organizationName}) en Veyro. El enlace solo concede acceso de cliente al evento.`
    : `Use this link to access ${eventName} (${organizationName}) as a client in Veyro. This link only grants client access to the event.`;
  const footer = isSpanish
    ? "Si no esperabas este acceso, ignora este correo."
    : "If you were not expecting this access, you can ignore this email.";
  const buttonLabel = isSpanish ? "Abrir evento" : "Open event";

  return {
    html: renderVeyroEmailLayout({
      body,
      buttonLabel,
      footer,
      title: subject,
      url: accessUrl
    }),
    subject,
    text: `${body}\n\n${buttonLabel}: ${accessUrl}\n\n${footer}`
  };
}

export function buildTransferRejectionEmail({
  clientName,
  destinationName,
  eventName,
  locale,
  note,
  originName,
  pickupAt,
  reason,
  transferUrl
}: {
  clientName: string;
  destinationName: string;
  eventName: string;
  locale: Locale;
  note: string;
  originName: string;
  pickupAt: string;
  reason: string;
  transferUrl: string;
}) {
  const isSpanish = locale === "es";
  const pickup = formatDate(pickupAt, locale);
  const greeting = clientName.trim()
    ? isSpanish
      ? `Hola ${clientName.trim()},`
      : `Hello ${clientName.trim()},`
    : isSpanish
      ? "Hola,"
      : "Hello,";
  const subject = isSpanish
    ? "Tu solicitud de transfer no ha podido ser aceptada"
    : "Your transfer request could not be accepted";
  const body = isSpanish
    ? `${greeting} Lo sentimos, pero tu solicitud para ${eventName}, prevista el ${pickup} desde ${originName} hasta ${destinationName}, no ha podido ser aceptada. Motivo: ${reason}. ${note}`
    : `${greeting} We are sorry, but your request for ${eventName}, scheduled for ${pickup} from ${originName} to ${destinationName}, could not be accepted. Reason: ${reason}. ${note}`;
  const footer = isSpanish
    ? "Si necesitas ayuda, contacta con el equipo de coordinación del evento."
    : "If you need help, please contact the event coordination team.";
  const buttonLabel = isSpanish ? "Ver solicitud" : "View request";

  return {
    html: renderVeyroEmailLayout({
      body,
      buttonLabel,
      footer,
      title: subject,
      url: transferUrl
    }),
    subject,
    text: `${body}\n\n${buttonLabel}: ${transferUrl}\n\n${footer}`
  };
}

export function buildDriverReadyEmail({
  clientName,
  locale,
  pickupAt,
  pickupName,
  transferUrl
}: {
  clientName: string;
  locale: Locale;
  pickupAt: string;
  pickupName: string;
  transferUrl: string;
}) {
  const isSpanish = locale === "es";
  const pickupTime = formatDate(pickupAt, locale);
  const greeting = clientName.trim()
    ? isSpanish
      ? `Hola ${clientName.trim()},`
      : `Hello ${clientName.trim()},`
    : isSpanish
      ? "Hola,"
      : "Hello,";
  const subject = isSpanish
    ? "Tu conductor ya está listo para recogerte"
    : "Your driver is ready for pickup";
  const body = isSpanish
    ? `${greeting} Tu conductor ya ha llegado y está listo para tu transfer. Punto de recogida: ${pickupName}. Hora del transfer: ${pickupTime}. Por favor, acude al punto de recogida cuando estés listo.`
    : `${greeting} Your driver has arrived and is ready for your transfer. Pickup: ${pickupName}. Transfer time: ${pickupTime}. Please go to the pickup point when you are ready.`;
  const footer = isSpanish
    ? "Este aviso pertenece únicamente a tu transfer de Veyro."
    : "This notification only relates to your Veyro transfer.";
  const buttonLabel = isSpanish ? "Ver transfer" : "View transfer";

  return {
    html: renderVeyroEmailLayout({
      body,
      buttonLabel,
      footer,
      title: subject,
      url: transferUrl
    }),
    subject,
    text: `${body}\n\n${buttonLabel}: ${transferUrl}\n\n${footer}`
  };
}

export function buildEmailTestTemplate({
  appBaseUrl,
  date,
  environment
}: {
  appBaseUrl: string;
  date: string;
  environment: string;
}) {
  const body = `This is a Veyro transactional email test from ${environment}. Date: ${date}. Base URL: ${appBaseUrl}.`;

  return {
    html: renderVeyroEmailLayout({
      body,
      buttonLabel: "Open Veyro",
      footer: "This email does not contain tokens or sensitive data.",
      title: "Veyro email test",
      url: appBaseUrl
    }),
    subject: "Veyro email test",
    text: `${body}\n\nThis email does not contain tokens or sensitive data.`
  };
}
