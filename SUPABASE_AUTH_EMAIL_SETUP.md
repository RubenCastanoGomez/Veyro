# Supabase Auth Email Setup

Veyro keeps Supabase Auth as the internal identity provider, but users should see Veyro branding in every auth-related email.

## Strategy

Use **Supabase Auth Custom SMTP** plus Veyro-branded Supabase Auth templates.

This is preferred for the pilot because:

- Supabase continues generating and verifying secure auth tokens.
- Veyro does not implement custom password or token logic.
- The `/auth/callback` route handles both Supabase PKCE `code` callbacks and server-side `token_hash + type` callbacks. The prepared templates use `{{ .RedirectTo }}` plus `{{ .TokenHash }}` so Veyro can verify the token server-side, set the session cookies, and preserve `next`.
- Gmail SMTP is already configured for Veyro operational email and can also be used by Supabase Auth.
- A Send Email Hook is not necessary yet and would add webhook-signature and retry complexity.

## Auth Email Inventory

| Email                  | Sender layer                  | Status                                                |
| ---------------------- | ----------------------------- | ----------------------------------------------------- |
| Confirm signup         | Supabase Auth via Custom SMTP | Configure in Supabase Dashboard                       |
| Reset password         | Supabase Auth via Custom SMTP | Configure in Supabase Dashboard                       |
| Magic link             | Supabase Auth via Custom SMTP | Template prepared, flow not exposed in UI             |
| Change email           | Supabase Auth via Custom SMTP | Configure in Supabase Dashboard                       |
| Invite user            | Supabase Auth via Custom SMTP | Template prepared for Supabase-managed invites        |
| Reauthentication       | Supabase Auth via Custom SMTP | Configure if enabled                                  |
| Security notifications | Supabase Auth                 | Audit and customize where Dashboard exposes templates |
| Driver invitation      | Veyro EmailService            | Already Gmail-capable                                 |
| Invitation resend      | Veyro EmailService            | Already Gmail-capable                                 |
| Client access          | Veyro EmailService            | Already Gmail-capable                                 |

## SMTP Settings

In Supabase Dashboard:

Authentication -> SMTP Settings -> Enable Custom SMTP

For the current Gmail pilot:

```text
Sender name: Veyro
Sender email: byrubeng@gmail.com
Host: smtp.gmail.com
Port: 465
Username: byrubeng@gmail.com
Password: Google app password
```

Use the same Google app password configured in `.env.local` as `GMAIL_SMTP_APP_PASSWORD`.

Do not use a normal Gmail password. Do not set `Sender email` to `noreply@veyro.com` until that sender is authorized by the provider.

## Production Sender

For production, prefer a domain-owned address:

```text
Veyro <noreply@veyro.com>
```

or:

```text
Veyro <notifications@veyro.com>
```

Use Google Workspace SMTP Relay, Resend, Postmark, SES, or another transactional provider.

Before production, configure SPF, DKIM, DMARC, verified sender/domain, bounce handling, complaint handling, and HTTPS `APP_BASE_URL`.

## URL Configuration

In Supabase Dashboard:

Authentication -> URL Configuration

Local:

```text
Site URL: http://localhost:3000
Redirect URLs:
http://localhost:3000/auth/callback
http://localhost:3000/**
```

Production:

```text
Site URL: https://DOMINIO_REAL
Redirect URLs:
https://DOMINIO_REAL/auth/callback
https://DOMINIO_REAL/**
```

Replace `DOMINIO_REAL` with the final Veyro app domain. Do not hardcode a production domain until it is confirmed.

## Email Templates

In Supabase Dashboard:

Authentication -> Email Templates

Copy the matching file from:

```text
supabase/email-templates/
```

Prepared templates:

- `confirm-signup.en.html`
- `confirm-signup.es.html`
- `reset-password.en.html`
- `reset-password.es.html`
- `magic-link.en.html`
- `magic-link.es.html`
- `change-email.en.html`
- `change-email.es.html`
- `invite-user.en.html`
- `invite-user.es.html`
- `reauthentication.en.html`
- `reauthentication.es.html`

Subjects are listed in `supabase/email-templates/SUBJECTS.md`.

The link templates intentionally do not use `{{ .ConfirmationURL }}`. They build links with:

```text
{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=<flow>
```

This follows Supabase's documented server-side callback pattern: `{{ .TokenHash }}` is the hashed token for `verifyOtp`, and `{{ .RedirectTo }}` is the URL passed by Veyro when calling `signUp`, `resetPasswordForEmail`, `signInWithOtp`, or invite APIs.

Make sure every Veyro auth call uses a redirect URL that already contains a query string, for example:

```text
http://localhost:3000/auth/callback?next=/select-event
http://localhost:3000/auth/callback?next=/reset-password
http://localhost:3000/auth/callback?next=/invite/<token>
http://localhost:3000/auth/callback?next=/join/<token>
```

That allows the template to append `&token_hash=...&type=...` safely.

## Testing

Confirm signup:

```text
register -> email -> /auth/callback -> /select-event or preserved next
```

Recovery:

```text
forgot-password -> email -> /auth/callback -> /reset-password -> update password -> /login?status=password_updated
```

Invite and join continuations must preserve their original `next` values:

```text
/invite/<token>
/join/<token>
```

## Locale Limitation

Supabase Dashboard usually exposes one active template per auth email type. For the pilot, choose Spanish or English based on the event audience.

If Veyro needs dynamic per-user language for Supabase Auth emails, the next step is a Supabase Send Email Hook that verifies webhook signatures and delegates to Veyro's `EmailService`.

## Security Notes

- Do not include service role keys or SMTP passwords in templates.
- Do not expose raw tokens outside Supabase-provided links.
- Keep all action links routed through Veyro callback URLs.
- Keep `.env.local` private.
- Review security notification templates in the Dashboard and make sure no user-facing email displays Supabase branding.
