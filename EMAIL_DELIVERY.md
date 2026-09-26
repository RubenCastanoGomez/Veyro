# Email Delivery

Veyro has a small `EmailService` adapter in `src/features/email/service.ts`.

Supabase Auth still owns verification and password recovery emails. Configure Custom SMTP and Veyro-branded templates in Supabase Auth so no user-facing Auth email appears to come from Supabase. The Veyro adapter owns operational emails such as driver invitations and client-access messages.

See [SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md).

## Providers

Current provider options:

- `EMAIL_PROVIDER=none`: no email is sent; the server action reports that delivery is not configured and returns a copyable link to the authorized coordinator.
- `EMAIL_PROVIDER=disabled`: same behavior as `none`.
- `EMAIL_PROVIDER=gmail`: sends through Gmail SMTP with Nodemailer, `smtp.gmail.com`, port `465`, `secure=true`, and a Google app password.
- `EMAIL_PROVIDER=resend`: sends transactional email through the Resend HTTP API using `RESEND_API_KEY`.

## Variables

```env
APP_BASE_URL=
EMAIL_PROVIDER=none
EMAIL_FROM=
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=
EMAIL_REPLY_TO=
GMAIL_SMTP_USER=
GMAIL_SMTP_APP_PASSWORD=
RESEND_API_KEY=
```

For Gmail, set:

```env
EMAIL_PROVIDER=gmail
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=your-account@gmail.com
EMAIL_REPLY_TO=your-account@gmail.com
GMAIL_SMTP_USER=your-account@gmail.com
GMAIL_SMTP_APP_PASSWORD=your-google-app-password
APP_BASE_URL=http://localhost:3000
```

Never use a normal Gmail password. Use a Google app password and keep it only in `.env.local`.

## Scripts

```bash
pnpm email:verify
pnpm email:test --to you@example.com
```

`email:verify` checks SMTP authentication without sending a message. `email:test` sends one simple test email and refuses production sends unless explicitly forced.

## Security

Invitation tokens are not logged by the adapter. The seed script prints demo tokens only for local testing.

Before a production pilot, configure a real sending domain, SPF/DKIM, complete the legal identity configuration, and complete final legal review.

## Auth Phase Final Verification

- `EMAIL_PROVIDER=none` returns `not_configured` and exposes a manual one-time link to the coordinator.
- `EMAIL_PROVIDER=gmail` sends through Gmail SMTP and stores `sent` or `failed`.
- `EMAIL_PROVIDER=resend` sends through Resend and stores `sent` or `failed`.
- Provider errors are stored without secrets.
- Templates are locale-aware for English and Spanish.
- Verification and recovery emails must use Veyro-branded Supabase Auth templates and redirect URLs pointing to `/auth/callback`.

Gmail is suitable for development and low-volume pilots. For higher volume, keep the adapter and switch to Google Workspace SMTP Relay, Resend, Postmark, or SES.
