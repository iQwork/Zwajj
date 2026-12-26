/**
 * Firestore Security Rules Test Specification (Dirty Dozen)
 * Run against Firebase Local Emulator Suite when deploying to production:
 *   npx firebase emulators:exec "npx tsx firestore.rules.test.ts"
 *
 * All 12 adversarial attacks documented in /security_spec.md MUST return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  { id: 1, name: 'Privilege Escalation', collection: 'accounts_private', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Reject role:"admin" during user signup' },
  { id: 2, name: 'Shadow Field Injection', collection: 'profiles', operation: 'update', expected: 'PERMISSION_DENIED', description: 'Reject ghost field isVerified:true via hasOnly()' },
  { id: 3, name: 'Cross-User Profile Overwrite', collection: 'profiles', operation: 'update', expected: 'PERMISSION_DENIED', description: 'User A cannot mutate User B profile' },
  { id: 4, name: 'Unauthorized Chat Eavesdropping', collection: 'conversations/chatAB/messages', operation: 'get', expected: 'PERMISSION_DENIED', description: 'User C cannot read messages between A and B' },
  { id: 5, name: 'Impersonated Message Send', collection: 'conversations/chatAB/messages', operation: 'create', expected: 'PERMISSION_DENIED', description: 'User A (or Admin) cannot send message with senderId != auth.uid' },
  { id: 6, name: 'Status Shortcutting', collection: 'marriage_requests', operation: 'update', expected: 'PERMISSION_DENIED', description: 'Sender cannot mark their own request as accepted' },
  { id: 7, name: 'ID Poisoning', collection: 'profiles', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Reject document IDs >128 chars or containing invalid symbols' },
  { id: 8, name: 'Oversized Message Payload', collection: 'conversations/chatAB/messages', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Reject message text >1500 chars' },
  { id: 9, name: 'Private Credential Scrape', collection: 'accounts_private', operation: 'list', expected: 'PERMISSION_DENIED', description: 'Non-admin cannot list accounts_private' },
  { id: 10, name: 'Unverified Admin Email Spoof', collection: 'admin_audit_logs', operation: 'list', expected: 'PERMISSION_DENIED', description: 'Reject matching email when email_verified is false' },
  { id: 11, name: 'Report Tampering', collection: 'reports', operation: 'update', expected: 'PERMISSION_DENIED', description: 'Non-admin cannot resolve/dismiss reports' },
  { id: 12, name: 'Audit Log Erasure', collection: 'admin_audit_logs', operation: 'delete', expected: 'PERMISSION_DENIED', description: 'Nobody may update or delete audit logs' },
];
