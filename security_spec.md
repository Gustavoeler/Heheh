# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. **Admin Exclusivity (`appConfig/global`)**: Only an authenticated user with `request.auth.token.email == 'guhzin75@gmail.com'` AND `request.auth.token.email_verified == true` can create or update global prize text, WhatsApp group URL, or Libertadores bonus configuration. No client can self-escalate to admin via user profile fields.
2. **PII Isolation (`users/{userId}/private/info`)**: User emails are stored strictly under `users/{userId}/private/info` and are readable only by the profile owner (`request.auth.uid == userId`) or the verified admin. Public profiles (`users/{userId}/public/profile`) contain only non-PII display names and manager codes.
3. **Room Membership Atomicity (`rooms/{roomId}` + `rooms/{roomId}/members/{memberUid}`)**:
   - A room can be created only by a verified signed-in user setting `hostUid == request.auth.uid`, `memberCount == 1`, `memberUids == [request.auth.uid]`, and server timestamps (`request.time`).
   - Joining a room requires an atomic batch updating `rooms/{roomId}` (`memberCount + 1`, appending `request.auth.uid` to `memberUids`, `existsAfter` on the member doc) AND creating `rooms/{roomId}/members/{request.auth.uid}` (`getAfter` checks `uid in memberUids`).
4. **Terminal State Locking**: Once a room reaches `status == 'FINISHED'`, non-admin host/member updates are denied.
5. **No Blanket List Scraping**: `rooms` `allow list` explicitly evaluates `resource.data.isPublic == true || request.auth.uid in resource.data.memberUids || isVerifiedAdmin()`. `members` `allow list` checks parent room membership via `get()`.
6. **Strict Field Allowlists & Size Bounds**: Every string field enforces `.size()` limits, every ID matches `^[a-zA-Z0-9_\-]+$`, and every `create`/`update` uses `hasAll`/`hasOnly` and `affectedKeys().hasOnly()`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Write `appConfig/global` with `token.email = 'guhzin75@gmail.com'` and `token.email_verified = false`.
2. **Regular User Prize Tampering**: Authenticated non-admin (`vitrinehub2@gmail.com`) attempts to update `appConfig/global.prizeValueText` or `whatsappGroupUrl`.
3. **Shadow Field Injection on Room Create**: Create `rooms/r1` including extra field `isOfficialPrizeBypass: true`.
4. **Identity Spoofing on Room Create**: User A tries to create `rooms/r2` with `hostUid = 'userB'`.
5. **Orphan Member Create (Bypassing Atomicity)**: User tries to create `rooms/r1/members/{uid}` without atomically adding their UID to `rooms/r1.memberUids`.
6. **Max-Players Overflow**: User tries to join a room where `memberCount >= maxPlayers`.
7. **ID Poisoning**: Create `rooms/` doc with 1.5KB junk document ID or invalid characters (`room/../../admin`).
8. **Type / Value Poisoning**: Update `rooms/r1` setting `name` to a 2KB string or `matchDurationMinutes` to `999`.
9. **Client Timestamp Spoofing**: Create `rooms/r3` passing past/future `createdAt` instead of `request.time`.
10. **Cross-User PII Read**: User A attempts `get` on `users/userB/private/info`.
11. **Terminal State Mutation**: Host attempts to modify `rooms/finishedRoom` after `status == 'FINISHED'`.
12. **Member Impersonation Update**: User A attempts to update `rooms/r1/members/userB` club details.
