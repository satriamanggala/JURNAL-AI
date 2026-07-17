# Security Specification: Kumparan AI Assistant Firestore Database

## 1. Data Invariants
- A `Draft` document must be owned by the user who created it (`ownerId == request.auth.uid`).
- A user can only read, create, update, and delete their own drafts.
- Draft content (`topic`, `format`, `tone`, `additionalInfo`, `article`) must respect the length limits defined in `firebase-blueprint.json` (e.g. topic <= 1000, additionalInfo <= 10000, article <= 50000).
- Timestamps `createdAt` and `updatedAt` must be set via server timestamps (`request.time`).
- The `ownerId` and `id` must be immutable once created.

## 2. The "Dirty Dozen" Malicious Payloads (TDD Test Cases)

Below are 12 specific payloads designed to break identity, integrity, and safety:

### Payload 1: Identity Spoofing (Setting ownerId to someone else)
```json
{
  "id": "draft_123",
  "ownerId": "attacker_user_id",
  "topic": "Gempa Bumi Jakarta",
  "format": "Straight News",
  "tone": "Casual",
  "additionalInfo": "Info gempa",
  "article": "Draf artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "2026-07-12T18:00:00Z",
  "updatedAt": "2026-07-12T18:00:00Z"
}
```
*Expected Result:* `PERMISSION_DENIED` because `ownerId` does not match `request.auth.uid`.

### Payload 2: Privilege Escalation / Ghost Fields (Shadow Update)
```json
{
  "id": "draft_123",
  "ownerId": "current_user_id",
  "topic": "Gempa Bumi Jakarta",
  "format": "Straight News",
  "tone": "Casual",
  "additionalInfo": "Info gempa",
  "article": "Draf artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "2026-07-12T18:00:00Z",
  "updatedAt": "2026-07-12T18:00:00Z",
  "isAdmin": true
}
```
*Expected Result:* `PERMISSION_DENIED` due to extra unauthorized field `isAdmin`.

### Payload 3: Value Poisoning (Massive string in topic)
```json
{
  "id": "draft_123",
  "ownerId": "current_user_id",
  "topic": "A".repeat(1001),
  "format": "Straight News",
  "tone": "Casual",
  "additionalInfo": "Info",
  "article": "Artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "2026-07-12T18:00:00Z",
  "updatedAt": "2026-07-12T18:00:00Z"
}
```
*Expected Result:* `PERMISSION_DENIED` because `topic` exceeds `maxLength: 1000`.

### Payload 4: Invalid Client-Side Timestamp Spoofing
```json
{
  "id": "draft_123",
  "ownerId": "current_user_id",
  "topic": "Gempa Bumi Jakarta",
  "format": "Straight News",
  "tone": "Casual",
  "additionalInfo": "Info gempa",
  "article": "Draf artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "2010-01-01T00:00:00Z",
  "updatedAt": "2010-01-01T00:00:00Z"
}
```
*Expected Result:* `PERMISSION_DENIED` because `createdAt` must match `request.time`.

### Payload 5: Missing Required Fields
```json
{
  "id": "draft_123",
  "ownerId": "current_user_id",
  "topic": "Gempa Bumi Jakarta",
  "format": "Straight News"
}
```
*Expected Result:* `PERMISSION_DENIED` because keys do not match exactly of Draft entity.

### Payload 6: Field Type Poisoning (String array instead of string for format)
```json
{
  "id": "draft_123",
  "ownerId": "current_user_id",
  "topic": "Gempa Bumi Jakarta",
  "format": ["Straight News"],
  "tone": "Casual",
  "additionalInfo": "Info gempa",
  "article": "Draf artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "request.time",
  "updatedAt": "request.time"
}
```
*Expected Result:* `PERMISSION_DENIED` because `format` is not a string.

### Payload 7: Update Immutables (Attempting to change ownerId on Update)
```json
{
  "id": "draft_123",
  "ownerId": "attacker_user_id",
  "topic": "Gempa Bumi Jakarta Baru",
  "format": "Straight News",
  "tone": "Casual",
  "additionalInfo": "Info gempa",
  "article": "Draf artikel...",
  "timestamp": "12:00 - 12 Jul",
  "createdAt": "2026-07-12T18:00:00Z",
  "updatedAt": "request.time"
}
```
*Expected Result:* `PERMISSION_DENIED` because `ownerId` cannot be changed during an update.

### Payload 8: Injection / Path Poisoning on draftId
*Expected path:* `/drafts/attacker-owned-document-id-with-special-chars-<>?`
*Expected Result:* `PERMISSION_DENIED` because document ID must be valid and conform to `isValidId()` alphanumeric check.

### Payload 9: Unauthenticated Write
*Expected Action:* Any write request without Auth header.
*Expected Result:* `PERMISSION_DENIED`.

### Payload 10: Unverified Email Write
*Expected Action:* Write request from user whose Google account is not email-verified.
*Expected Result:* `PERMISSION_DENIED` because standard write operations require `request.auth.token.email_verified == true`.

### Payload 11: Read/Get other user's draft
*Expected Action:* Read request to `/drafts/another_user_draft_1` by `current_user_id`.
*Expected Result:* `PERMISSION_DENIED`.

### Payload 12: List query scraping (Blanket List without filtering)
*Expected Action:* List query to `/drafts` without checking `ownerId == request.auth.uid`.
*Expected Result:* `PERMISSION_DENIED` because `allow list` strictly checks `resource.data.ownerId == request.auth.uid`.

## 3. Test Runner Definition
We will verify these rules using standard test validations and automated linting.
