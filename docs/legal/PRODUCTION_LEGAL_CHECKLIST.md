# Production Legal Checklist

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

## Legal identity

- [ ] Incorporate/select the legal operator.
- [ ] Configure operator name, identifier, registered address, country and legal/privacy emails.
- [ ] Run `LEGAL_REQUIRE_COMPLETE=true pnpm legal:check` successfully.
- [ ] Approve Terms, Privacy, Legal Notice, Cookie Policy and Driver Location Notice with counsel.
- [ ] Confirm governing law, jurisdiction and commercial liability terms.

## Roles and contracts

- [ ] Confirm controller/processor allocation for each deployment.
- [ ] Execute organization agreement and DPA where required.
- [ ] Confirm lawful basis and employment/contract notices for Driver location.
- [ ] Approve retention schedule, legal-hold and DSR process.

## Providers

- [ ] Supabase production region, DPA and subprocessors confirmed.
- [ ] Vercel region/logging/configuration and DPA confirmed.
- [ ] Expo push/build processing reviewed.
- [ ] Apple and Google developer terms and privacy declarations completed.
- [ ] Final email provider selected and DPA/region reviewed.
- [ ] Active maps, routing and geocoding providers confirmed with terms/regions.
- [ ] International-transfer mechanisms documented where needed.

## Operations

- [ ] Configure and monitor retention scheduler after dry-run approval. **SCHEDULER CONFIGURATION REQUIRED.**
- [ ] Establish privacy/security contacts and incident escalation.
- [ ] Train Coordinators and Drivers on free-text minimization and location use.
- [ ] Test DSR export, restriction, deletion/anonymization and membership revocation.
- [ ] Reassess cookie/CMP requirements before adding analytics or marketing technology.
- [ ] Submit final Apple App Privacy and Google Play Data Safety declarations.
