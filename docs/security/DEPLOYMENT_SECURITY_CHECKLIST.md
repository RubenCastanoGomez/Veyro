# Deployment Security Checklist

Use `Passed`, `Failed`, or `Pending`. Do not infer dashboard state from code.

## Repository And CI

- [ ] `main` requires pull-request review and green checks.
- [ ] Secret scanning and dependency alerts are enabled.
- [ ] `pnpm install --frozen-lockfile`, typecheck, lint, Prettier, tests, secret
      scan, and builds pass.
- [ ] `.env.local`, `.next`, native artifacts, and credentials are untracked.
- [ ] No real key appears in staged diff or Git history.

## Supabase

- [ ] Apply `20260729105513_web_security_hardening.sql` to staging first.
- [ ] Re-run security and performance advisors.
- [ ] Confirm RLS enabled on every exposed operational table.
- [ ] Confirm internal trigger helpers are not executable by `anon` or
      `authenticated`.
- [ ] Execute negative client/driver/coordinator cross-event tests.
- [ ] Enable leaked-password protection.
- [ ] Review Auth email/OTP expiry, reuse, session lifetime, redirect allowlist,
      CAPTCHA, and MFA policy.
- [ ] Restrict dashboard access and require MFA for administrators.
- [ ] Configure backups/PITR appropriate to the deployment plan.

## Vercel And HTTPS

- [ ] Production and preview environment variables are scoped separately.
- [ ] Service role, mail, and routing secrets are server-only.
- [ ] HTTPS redirect and certificate are valid.
- [ ] HSTS appears only over production HTTPS.
- [ ] CSP, frame, MIME, referrer, permissions, and cross-origin headers match
      `src/lib/security/headers.ts`.
- [ ] Private API responses contain `Cache-Control: private, no-store`.
- [ ] No permissive CORS response is present.
- [ ] Add distributed rate limits/WAF rules for abusive endpoints.
- [ ] Logs do not contain cookies, tokens, provider keys, or raw personal data.

## Providers And DNS

- [ ] Mail sender domain has SPF, DKIM, and DMARC; fallback behavior is tested.
- [ ] Routing/geocoding quotas and billing alerts are configured.
- [ ] Provider keys use the narrowest available restrictions.
- [ ] Previously shared keys are regenerated.
- [ ] DNS ownership and registrar accounts use MFA.

## Release Verification

- [ ] Public login, callback, invitation, and join-link flows pass.
- [ ] Client, driver, and coordinator roles cannot cross event/organization
      boundaries.
- [ ] Transfer and driver state-machine negative tests pass.
- [ ] Location writes require an active shift.
- [ ] Realtime subscriptions expose only authorized event/transfer data.
- [ ] Security headers are checked with a real browser and HTTP client.
- [ ] Rollback migration/deploy procedure is known and tested in staging.
