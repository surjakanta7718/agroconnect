# Multi-role MongoDB + MVC refactor

## Data model
One User document per unique email/phone. roles is a bounded array of role/status objects (farmer, mill_owner, inspector, admin), with role approval metadata. millProfile is an embedded subdocument because the existing business model supports one mill per owner. No duplicate user accounts or password hashes. A single atomic conditional update adds another role; no multi-document transaction is needed for account creation or role application. No unique multikey index is used for per-document role uniqueness: it would not enforce uniqueness within one array. The conditional update and schema validation enforce it.

Business records retain their existing User ObjectId references. Public mill projections now expose millProfile.millName and millProfile.millLocation, not license number. Admin user list includes role status and license details for review. If multiple mills per owner become necessary, introduce a Mill collection and reference the mill ID from requirements.

## MVC
React is the view. Routes -> authentication/authorization middleware -> controller -> service -> Mongoose model -> MongoDB. Controllers adapt HTTP requests/responses; services contain rules and queries; centralized error middleware handles errors. Auth tokens identify users; the server reads current approved roles from the database on each authenticated request. The frontend role selection is navigation only, not an authorization mechanism.

## API changes
- POST /api/auth/register: same initial role form, one account only; sets the cookie on successful signup.
- POST /api/auth/login: sets an HttpOnly session cookie and returns user.roles (no token in JSON).
- POST /api/auth/logout: expires the cookie; returns 204.
- GET /api/auth/me: current account and role states.
- POST /api/auth/roles: authenticated request for a new public role; mill_owner requires licenseNo, millName, millLocation.
- PUT /api/admin/users/:userId/roles/:role: {status: "approved"|"rejected"|"suspended"}. Admin role cannot be changed using this endpoint.
- Existing business endpoints remain, now requiring approved roles and checking ownership. Existing frontend consumers are updated.
- Public signup cannot grant admin. Farmers are automatically approved; inspectors and mill owners require approval. Rejected/suspended roles require admin review rather than duplicate applications.

## Cookie authentication
- No JWT in JavaScript, localStorage, JSON response, or Bearer header. The server creates a signed identity-only JWT and sends it via Set-Cookie. React calls /auth/me on mount or login to retrieve current account permissions. Old token/user localStorage entries are removed.
- Production (NODE_ENV=production): __Host-agroconnect_session, HttpOnly, Secure, SameSite=Strict, Path=/, host-only, Max-Age=86400. HTTPS at the public entry point is mandatory (e.g. TLS-enabled load balancer). Development on localhost uses agroconnect_session without Secure. Use localhost consistently, not a mixture of localhost and 127.0.0.1.
- Same-origin Docker deployment uses /api. Separate frontend origins must be trusted, same-site, and explicitly set via APP_ORIGINS (comma-separated exact origins; HTTPS only in production). Local Vite localhost ports 5173 and 5174 are allowed during development. Never allow arbitrary origins or cross-site frontends.
- Each unsafe API method, including register, login and logout, requires the X-AgroConnect-CSRF: 1 header. Browser cross-origin writes with this header must first pass a restrictive credentialed CORS preflight; SameSite=Strict is defense in depth. All GET/HEAD endpoints must remain read-only. Non-browser API consumers must use a cookie jar and send the header on writes. No Bearer fallback.
- The frontend verifies the cookie by calling GET /api/auth/me after login and registration, loads current roles on reload/focus, and only redirects after logout succeeds. Logout clears the cookie but does not revoke a copied JWT. Avoid HTTP caching of API responses.
- Existing users must sign in again after switching to cookie auth. Rotate JWT_SECRET at rollout to invalidate old JWTs, including those formerly saved in localStorage.
- Tests: npm test in backend; in browser verify Set-Cookie flags, no token in response/localStorage, persistence on reload, protected requests, role status changes, logout clears cookie, 401 after logout, 403 on omitted CSRF header, and untrusted-origin preflights denied. Verify the production HTTPS endpoint before merging main.

## Existing data migration — BEFORE merging/deploying
1. Back up the database, verify the backup, stop all old application instances and prevent writes. Audit existing admin accounts and ensure ADMIN_EMAIL is the legitimate verified admin. The old registration endpoint accepted admin roles; migration suspends all other legacy admins. Resolve any existing account conflict manually.
2. From backend/, install dependencies with npm ci and set MONGODB_URI and ADMIN_EMAIL in the environment (dotenv reads backend/.env if present).
3. Run node migrations/multiRole.js. The script preserves user IDs and hashes, copies role status, moves mill fields into millProfile, and removes legacy fields. It checks normalized email collisions, and skips already migrated documents. If it stops on bad data, resolve it and rerun before starting the new app. Do not run concurrently with the old app.
4. Verify user counts, role states, references, and mill profiles. Run npm test; run npm ci and npm run build in frontend/. Start new app only after migration succeeds. New startup refuses legacy role documents.
5. Do not roll back to old code against migrated data. Restore the backup or prepare a compatible reverse migration. Rotate JWT_SECRET if legacy tokens or credentials may have been compromised; instruct users to log in again. Deployment on main triggers ECS, so coordinate the migration first.

Fresh databases do not need migration. Local docker-compose uses standalone MongoDB.

## Test plan
Test signup (duplicate email/phone and admin rejection), login, multiple roles, concurrent duplicate role requests, pending role denied by API, approval of just one role, suspension while token is still valid, cross-account edits denied, self-dealing and inspector conflict denied, OTP not exposed to inspector/admin, unchanged historical IDs and dashboard switching. Unit tests cover role policy; run the full integration checklist against a disposable database before production.

## Known limitations / next steps
No live database was migrated. Role history records latest review only; a separate audit log is a future enhancement. OTP remains stored in plaintext for compatibility with the farmer's existing retrieval workflow, but is excluded from non-owner responses and generated cryptographically. Add hashing/delivery, expiry and attempt throttling next. Access tokens are one day and now stored in an HttpOnly cookie; refresh token rotation, server-side token revocation and rate limiting are future work. Inspection workflow uses guarded single-document updates and best-effort compensation, not an ACID multi-document transaction; a database failure between writes still needs reconciliation. Move to a replica set before implementing transactional inspection completion. Existing redundant document IDs are retained for compatibility. Indexes should be verified with explain against production-like data.
