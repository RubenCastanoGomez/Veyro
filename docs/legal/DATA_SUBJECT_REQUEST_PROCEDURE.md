# Data Subject Request Procedure

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

## Intake and verification

1. Record the request through the verified privacy contact without copying sensitive content into general support tools.
2. Verify identity proportionately. Never request credentials or raw auth tokens.
3. Identify organization, events, account ID, roles and whether Veyro is acting as processor or independent controller.
4. When Veyro is a processor, notify and coordinate with the responsible organization unless law prevents it.

## Scope and collection

Collect only relevant records: profile/account metadata, memberships, owned or assigned transfers, legal evidence, shifts, current live location, incidents, notification preferences/installations and security records. Use event and organization boundaries; do not expose other users.

## Response actions

- **Access/export:** produce a structured, human-readable export with third-party data redacted.
- **Correction:** correct source records through authorized workflows and preserve necessary audit integrity.
- **Restriction/objection:** disable processing or access where technically and legally appropriate; document exceptions.
- **Deletion:** remove live location, revoke memberships, disable/purge push installations and delete eligible data.
- **Anonymization:** use where operational, dispute, security or legal records must remain.

Do not use generic `delete auth user` as the procedure. Review transfer ownership, foreign keys, audit evidence, legal holds, contractual duties and fraud/security records first. Destructive execution is **MANUAL LEGAL REVIEW REQUIRED**.

## Completion

Record scope, approver, actions, exceptions and completion date without retaining unnecessary request identity documents. Notify the responsible organization and requester as appropriate. The legal response deadline and escalation path require jurisdiction-specific verification; no contractual SLA is created here.
