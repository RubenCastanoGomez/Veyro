# Incident Response

## Severity

- **SEV-1:** confirmed credential compromise, cross-tenant data access, active
  account takeover, exposed service role, or live location disclosure.
- **SEV-2:** exploitable authorization bypass or material operational disruption
  without confirmed broad exposure.
- **SEV-3:** contained weakness, suspicious behavior, or provider degradation.

## Immediate Procedure

1. Preserve evidence. Record time, environment, affected tenant/event, request
   identifiers, actor IDs, and observed impact without copying secrets into chat
   or tickets.
2. Contain. Revoke compromised credentials/sessions, disable affected links or
   accounts, and pause the vulnerable operation. Avoid deleting source evidence.
3. Assess scope. Review Supabase Auth/audit logs, database audit events, Vercel
   logs, GitHub history, and provider logs using least privilege.
4. Eradicate. Patch the root cause, rotate exposed credentials, and invalidate
   derived tokens. A secret committed to Git remains compromised even if later
   deleted.
5. Recover. Deploy through validated CI, verify RLS/advisors/headers, restore
   operations gradually, and monitor for recurrence.
6. Notify. Follow applicable contractual and legal requirements. Do not expose
   other customers, drivers, or internal assignment metadata in communications.
7. Review. Document timeline, cause, impact, controls that failed, and owned
   follow-up tasks.

## Credential Playbooks

- **Supabase service role/JWT:** rotate in Supabase, update managed deployment
  secrets, redeploy, revoke sessions where appropriate, inspect Data API access.
- **Mail provider:** revoke credential, rotate sender configuration, inspect
  delivery history and unauthorized sends.
- **Routing/geocoding:** rotate key, restrict domains/IPs/quotas where supported,
  inspect usage.
- **GitHub/Expo/Vercel:** revoke personal tokens, review sessions/deploys/actions,
  rotate connected secrets.

## Evidence Safety

Do not place full cookies, bearer tokens, reset/invitation links, passwords,
exact driver location histories, or service credentials in logs or tickets.
Use the structured redaction helper when application logging is added.

## Exercise

Run a tabletop exercise before production launch: leaked service key, stolen
coordinator session, and cross-event access report. Record owners and elapsed
containment time; this document intentionally does not invent an SLA.
