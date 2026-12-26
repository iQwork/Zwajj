# Security Specification — ميثاق الرحمة (Zero-Trust TDD)

## 1. Core Data Invariants
1. **Default Deny**: No collection is publicly readable or writable without explicit policy.
2. **PII & Credential Isolation**: Passwords are never stored in plaintext anywhere; `accounts_private` is never readable by other users.
3. **Role Immutability**: Standard users cannot create `/admins/{uid}` documents or assign `role: 'admin'`.
4. **Profile Ownership**: A user may only update or delete their own `/profiles/{uid}`, `/preferences/{uid}`, or `/features/{uid}` document.
5. **Consent-Gated Features**: `/features/{uid}` cannot be read by another user unless an approved `/feature_requests` record exists (or the owner enabled `allowDirectView`).
6. **Conversation Isolation**: Only `participantA`, `participantB`, or verified admins (`isAdmin()`) may read a `/conversations/{id}` document or its `/messages` subcollection. Non-participants get `PERMISSION_DENIED`.
7. **Admin Read-Only Chat Oversight**: Admins may read conversations/messages for safety oversight only; they cannot impersonate a user by sending messages as `senderId != request.auth.uid`.
8. **Terminal State Locking**: Once a `marriage_requests` document reaches `accepted`, `rejected`, or `cancelled`, non-admins cannot reopen or mutate its status.
9. **Immutable Timestamps & Ownership**: `createdAt`, `ownerId`, `fromUserId`, `senderId`, `blockerId`, and `reporterId` cannot be altered on update.
10. **Strict Payload Boundaries**: Every string, ID, and array enforces `.size()` limits to prevent storage exhaustion.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation**: `{ "uid": "user1", "role": "admin", "status": "active" }` → MUST return `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Updating `/profiles/user1` with `{ "displayName": "أحمد", "isVerified": true }` → MUST return `PERMISSION_DENIED`.
3. **Cross-User Profile Overwrite**: User A updating `/profiles/userB` → MUST return `PERMISSION_DENIED`.
4. **Unauthorized Chat Eavesdropping**: User C reading `/conversations/chatAB/messages/msg1` → MUST return `PERMISSION_DENIED`.
5. **Impersonated Message Send**: User A creating a message with `{ "senderId": "userB", "text": "مرحبا" }` → MUST return `PERMISSION_DENIED`.
6. **Status Shortcutting**: Sender `fromUserId` setting their own `marriage_requests` status to `"accepted"` → MUST return `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/profiles/` with a 200-char ID or invalid symbols (`../admin`) → MUST return `PERMISSION_DENIED`.
8. **Oversized Message Payload (Denial of Wallet)**: Message `text` length of 10,000 characters → MUST return `PERMISSION_DENIED`.
9. **Private Credential Scrape**: User A calling `get` or `list` on `/accounts_private` → MUST return `PERMISSION_DENIED`.
10. **Unverified Admin Email Spoof**: Token matching admin email with `email_verified: false` → MUST return `PERMISSION_DENIED`.
11. **Report Tampering**: Non-admin attempting to update a report's `status` to `"dismissed"` → MUST return `PERMISSION_DENIED`.
12. **Audit Log Erasure**: Any user or admin attempting to `delete` or `update` `/admin_audit_logs/{logId}` → MUST return `PERMISSION_DENIED`.
