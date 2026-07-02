# Gmail Email Setup

Veyro can send operational email through Gmail SMTP for development and low-volume pilots.

This integration uses:

- Host: `smtp.gmail.com`
- Port: `465`
- Secure: `true`
- Authentication: full Gmail address plus Google app password

Do not use the normal Gmail password.

## 1. Enable two-step verification

In the Google account that will send Veyro email, enable two-step verification.

## 2. Create an app password

Create a Google app password for Veyro. Copy it once and store it only in `.env.local`.

You can revoke this app password later from the Google account security page.

## 3. Configure `.env.local`

```env
EMAIL_PROVIDER=gmail
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=your-account@gmail.com
EMAIL_REPLY_TO=your-account@gmail.com
GMAIL_SMTP_USER=your-account@gmail.com
GMAIL_SMTP_APP_PASSWORD=your-google-app-password
APP_BASE_URL=http://localhost:3000
```

Keep `.env.local` private. It is ignored by Git.

## 4. Restart the app

```bash
pnpm dev
```

## 5. Verify SMTP

```bash
pnpm email:verify
```

The script prints provider, host, port, secure mode, masked user, and a sanitized result. It never prints the app password.

## 6. Send one test email

```bash
pnpm email:test --to you@example.com
```

The test email contains no invitation tokens or sensitive event data.

## 7. Test from Veyro

1. Sign in as a coordinator.
2. Create a driver invitation.
3. Confirm the invitation email arrives.
4. Open the invite link.
5. Accept the invitation.
6. Re-send another pending invitation and confirm the new email works.
7. Generate a client access link with a client email if you want Veyro to send it.

## Failure Modes

- `EAUTH` or `Invalid login`: confirm two-step verification is enabled and the app password is correct.
- Connection errors: confirm the network allows SMTP over port `465`.
- Gmail limits: Gmail is for development and low-volume pilots. For higher volume, switch the adapter to Google Workspace SMTP Relay, Resend, Postmark, or SES.

If Gmail is missing or disabled, Veyro keeps creating invitations and join links and shows the manual copy link instead of pretending email was sent.
