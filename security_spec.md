# Company Flow Security Specification

## 1. Data Invariants
1. **Strict Workspace Ownership**: Every workspace document (`/workspaces/{workspaceId}`) is owned exclusively by the boss whose Firebase Auth UID equals `workspaceId` and `ownerId`. Only that verified owner (`email_verified == true`) can read or write any document inside that workspace.
2. **Master Gate & Relational Sync**: All subcollection records (`workers`, `workerSecrets`, `attendance`, `weeklyPayrollEntries`) require `isWorkspaceOwner(workspaceId)` and `resource.data.ownerId == request.auth.uid` on reads, and matching `ownerId`/`workspaceId` on writes.
3. **Credential Isolation**: Worker password hashes and salts live exclusively in `/workspaces/{workspaceId}/workerSecrets/{workerId}`, never on the public `workers` roster record and never in plaintext.
4. **Atomic Worker Creation**: Creating a `workerSecrets/{workerId}` document requires the corresponding `workers/{workerId}` document to exist in the same committed state (`existsAfter`).
5. **Valid Days & Bounds**: Attendance records accept only `mon`–`sat`, status in `['present', 'half_day', 'absent']`, method in `['password', 'boss_manual']`, and valid `YYYY-MM-DD` week keys. All numeric rates and wages are finite, non-negative, and bounded.
6. **Temporal Integrity & Immutability**: `createdAt`, `checkedInAt`, and `updatedAt` must match `request.time` on creation; `updatedAt` must match `request.time` on update. `ownerId`, `workspaceId`, `workerId`, `weekKey`, `dayKey`, and `createdAt` cannot be modified after creation.
7. **Zero Shadow Fields**: Every `create` uses both `keys().hasAll(...)` and `keys().hasOnly(...)`. Every `update` uses `affectedKeys().hasOnly(...)` wrapped by its `isValid[Entity]()` helper.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get` / `list` on `/workspaces/{userAUid}/workers`.
2. **Owner Spoofing**: User A attempts to create a worker with `ownerId: userBUid`.
3. **Unverified Email Write**: Token with `email_verified: false` attempts to create a workspace or worker.
4. **Shadow Field Injection**: Create worker payload includes extra field `isAdmin: true`.
5. **ID Poisoning**: Create attendance document with a 200-character document ID containing spaces or `$`.
6. **Invalid Day Key**: Create attendance document with `dayKey: "sun"` or `"monday"`.
7. **Negative Daily Rate**: Create worker with `dailyRate: -50`.
8. **Plaintext / Short Password Hash**: Create `workerSecrets` doc with `passwordHash: "1234"` (fails hex + length >= 64 guard).
9. **Orphaned Secret**: Create `workerSecrets/ghostWorker` when `workers/ghostWorker` does not exist.
10. **Immutable Field Tampering**: Update `attendance` record changing `workerId` or `weekKey`.
11. **Timestamp Forgery**: Create worker with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
12. **Value Poisoning on Update**: Update `weeklyPayrollEntries` with `note` exceeding 200 chars or `bonus: -100`.
