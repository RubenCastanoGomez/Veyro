# Security Testing

## Automated Repository Checks

```bash
pnpm install --frozen-lockfile
CI=true pnpm typecheck
CI=true pnpm test
CI=true pnpm lint
CI=true pnpm exec prettier --check .
CI=true pnpm exec next build --webpack
pnpm secrets:check
```

Focused SEC-001 regression:

```bash
CI=true pnpm exec vitest run tests/security/security-hardening.test.ts
```

The security suite checks CSP/headers, private caching, error/log redaction,
strict DTOs, POST event activation, privilege/mass-assignment policy removal,
active-shift enforcement, atomic join links, and incident/timeline isolation.

## Staging Database Tests

After applying the migration:

1. Run Supabase security and performance advisors.
2. Inspect function `proconfig`, owner, security mode, and EXECUTE grants.
3. Execute the negative checks in `RLS_SECURITY_MATRIX.md` with separate
   anonymous/client/driver/coordinator sessions.
4. Verify direct Data API mutation attempts fail even when protected fields are
   added to an otherwise valid payload.
5. Submit concurrent access-link requests at `max_uses` and confirm the limit is
   not exceeded.
6. Verify future GPS samples and off-shift samples fail.

Use a non-production project and synthetic data. Never print access/refresh
tokens or the service role key.

## Browser And HTTP Tests

- Confirm private routes redirect or deny anonymous/wrong-role sessions.
- Confirm no state change occurs through GET.
- Inspect CSP/HSTS/frame/MIME/referrer/permissions headers.
- Confirm authenticated API responses are `private, no-store`.
- Confirm unsupported methods return 405 and no permissive CORS headers.
- Test notes/incidents with HTML/script-shaped text; it must render as text.
- Verify provider errors are sanitized and rate limits return 429.

## External Validation

The following are not proven by local tests:

- Supabase leaked-password, MFA, CAPTCHA, session, redirect, and SMTP settings;
- Vercel HTTPS, WAF/distributed limits, environment scoping, and log retention;
- GitHub branch protection, Dependabot, and private vulnerability reporting;
- DNS/mail SPF, DKIM, DMARC, and provider key restrictions.

Record evidence in the deployment checklist. Do not mark controls passed based
only on intended configuration.

## Dependency Audit

The registry-backed audit was not executed during SEC-001 because it transmits
the dependency inventory to an external service and explicit approval was not
granted. Once approved, run:

```bash
pnpm audit --audit-level=high --prod
```

Record the registry, date, findings, and remediation. Do not silently ignore
high or critical results.
