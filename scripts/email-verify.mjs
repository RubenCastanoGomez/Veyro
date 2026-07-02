import {
  createGmailTransporter,
  getGmailScriptConfig,
  gmailHost,
  gmailPort,
  gmailSecure,
  loadLocalEnv,
  maskEmail,
  sanitizeEmailError
} from "./email-common.mjs";

loadLocalEnv();

const gmail = getGmailScriptConfig();

console.log("Provider: gmail");
console.log(`Host: ${gmailHost}`);
console.log(`Port: ${gmailPort}`);
console.log(`Secure: ${gmailSecure}`);

if (!gmail.config) {
  console.log("Status: not_configured");
  console.log(`Error: ${gmail.error}`);
  process.exitCode = 1;
} else {
  console.log(`User: ${maskEmail(gmail.config.user)}`);

  try {
    await createGmailTransporter(gmail.config).verify();
    console.log("Status: verified");
  } catch (error) {
    console.log("Status: failed");
    console.log(`Error: ${sanitizeEmailError(error)}`);
    process.exitCode = 1;
  }
}
