# Store Privacy Declaration Checklist

Operational checklist for the App Store Connect **App Privacy** questionnaire and the
Google Play **Data safety** form. It records what the app actually sends, so the
submitted declarations match the shipped behaviour.

> This file is a source-controlled checklist, not a console automation. Nothing here
> changes App Store Connect or Play Console settings: a human operator performs every
> console step and records the evidence at the bottom.

## 1. Data flows to declare

| Flow | What is sent | Identifier | Recipient | Retention | Opt-out |
|------|--------------|------------|-----------|-----------|---------|
| EAS Observe diagnostics (only in builds shipping telemetry) | Startup performance, device and network state at startup, startup network activity counts, update and navigation timings, iOS memory warnings, JavaScript errors and native crashes with error message and stack trace | Pseudonymous, install-scoped identifier; legal classification requires operator review | Expo (EAS Observe), which processes data as a service provider | Deleted after 90 days; deletion runs in monthly batches so a record can remain for up to 120 days | Off before SDK import means no SDK import. After import, opt-out disables future EAS dispatch but cannot unload the SDK or remove its local error handler until process exit |
| Referral and reward requests (Referral/Reward service calls) | `X-Referral-Install-ID` header on referral and reward-entitlement requests; with a GitHub connection, the GitHub bearer token is sent as well | Random UUIDv4 generated on first use and kept in SecureStore (`gitnotes_install_id`); not a hardware ID, not resettable by the user | GitNotēs Worker (Cloudflare) | Per Worker retention policy; operator to confirm | Not covered by the telemetry switch; sent only when the user opens a referral/reward flow |
| RevenueCat purchases (builds with a RevenueCat API key) | Anonymous or `gitnotes:<provider>:<hostUserId>` app user ID, purchase and entitlement state, device and app metadata RevenueCat's SDK attaches to its requests. `com.revenuecat.purchases:purchases` pulls in `play-services-ads-identifier`, so the advertising-ID client is on the classpath; app code never calls `collectDeviceIdentifiers`, and `app.json` blocks `AD_ID` so Android 13+ returns no advertising ID | RevenueCat app user ID (an app-scoped identifier) | RevenueCat, as service provider | Per RevenueCat policy | None in-app; the SDK is configured at startup when a key is present |
| Firebase Cloud Messaging (bundled by `expo-notifications` on Android; **verify before declaring**) | `firebase-messaging` and `firebase-installations` are on the release classpath, but the repo has no `google-services.json`, so FirebaseApp probably never initializes and no FID is sent. Confirm on a release build (e.g. `adb logcat` for `FirebaseApp`/`FirebaseInstallations` traffic) and keep or drop this row accordingly | Firebase installation ID, only if FirebaseApp initializes | Google (Firebase) | Per Google Firebase policy | None in-app; only local notifications are scheduled by app code |
| Usage counters (only in builds shipping telemetry) | `app_open` once per successful app start, `git_host_action` once per successful user-initiated Git-host operation with one host from a fixed set (GitHub, GitLab, Gitea, Forgejo, other) | None. No identifier is attached | GitNotēs Worker; Cloudflare processes requests and hosts aggregate counters as a service provider | Daily aggregate counters bucketed in UTC, retained for 13 months. No event log, no per-user record | Settings switch stops future submissions; it does not delete recorded aggregates |

Neither flow carries note content, repository names or URLs, account identifiers,
tokens, exact hostnames, location, or free-form extra fields.
App code does not intentionally attach note, repository, account, or
authentication data to telemetry. Automatically captured error messages and
stacks may nevertheless contain sensitive values embedded by app code.

## 2. Pre-submission checks

- [ ] The Settings telemetry control is present, labelled, and states that it covers both diagnostics and usage counters.
- [ ] With telemetry off, no diagnostics dispatch and no counter submission happens, verified on a real device.
- [ ] Before declaring either flow live, verify the submitted platform build actually includes telemetry; otherwise describe it as a planned/release-gated flow.
- [ ] Operator has reviewed platform-specific data categories, linked-to-identity/tracking classifications, legal treatment of the pseudonymous install identifier, and third-party transfer/sharing classifications. Do not prefill these answers without platform/legal review.
- [ ] Verify the Cloudflare WAF rate-limit rule is configured and active before production intake. This is a prerequisite and is not verified by this checklist. Cloudflare may process source IP for its edge rule; Worker application code does not read or persist IP.
- [ ] The public privacy policy at `https://gitnotes.org/privacy` matches the flows in section 1. Re-run `node scripts/privacy-disclosure-assertions.mjs` in the landing repository after every policy edit.
- [ ] The in-app notice for this material policy change is versioned and dismissible (`PrivacyNoticeService`).
- [ ] A reviewer can reach the opt-out from the release notes of the submitted build.

## 3. App Store Connect (App Privacy)

Declare every data type that is collected, whether or not it is linked to identity:

- [ ] **Diagnostics → Crash Data**: classify JavaScript errors and native crashes, including error message and stack trace, based on the current platform definitions and legal review. Record linked-to-identity, tracking, and purpose classifications; do not assume “No”.
- [ ] **Diagnostics → Performance Data**: classify startup/render/interactive timings, startup network activity counts, device and network state under the current platform definitions and legal review. Record linked-to-identity, tracking, and purpose classifications; do not assume “No”.
- [ ] **Identifiers → Device ID**: classify the EAS Observe pseudonymous installation identifier, the referral installation UUID, and the RevenueCat app user ID under current platform definitions and legal review. Record linked-to-identity, tracking, and purpose classifications; do not assume “No”. Note its install-scoped, reinstall-reset nature.
- [ ] **Usage Data → Product Interaction**: classify `app_open` and `git_host_action` counters under current platform definitions and legal review. Record linked-to-identity, tracking, and purpose classifications; do not assume “No”. Note that counts are client-reported/unverified and cells below 20 events are withheld.
- [ ] Verify **Data Not Used to Track You** against actual shipped behavior and applicable platform definitions; do not preselect it without review.
- [ ] Review whether Expo and Cloudflare processing constitutes third-party transfer/sharing under each platform's current definitions and applicable law; record the reasoning.
- [ ] Confirm the opt-out is described in the notes field: turning it off stops future collection and dispatch, and does not erase counters that were already recorded.

## 4. Google Play (Data safety)

- [ ] **Crash logs** — collected, encrypted in transit, purpose: App Functionality / Diagnostics. Decide and record whether the Expo transfer counts as sharing with a third party, and justify that answer in the notes field.
- [ ] **App activity** — collected: the two aggregate event types only. Purpose: Analytics. The submission must not describe the counters as unique users.
- [ ] **Device or other IDs** — **must be declared as collected** (Play rejected version code 100 for omitting it: "Invalid Data safety form … Device Or Other IDs"). Play's definition covers app-scoped identifiers such as Firebase installation IDs and app-instance IDs, not just hardware IDs. Every identifier below leaves the device in a shipped Android build:
  - EAS Observe install-scoped identifier (builds shipping telemetry).
  - `X-Referral-Install-ID` UUID sent to the GitNotēs Worker on referral/reward requests.
  - RevenueCat app user ID.
  - Firebase installation ID from `firebase-messaging`, only if verified to initialize (see section 1).
  - Advertising ID: app code never calls RevenueCat's `collectDeviceIdentifiers`, and `app.json` blocks `AD_ID` (effective on Android 13+ only). `play-services-ads-identifier` is still compiled in via RevenueCat, and on Android 12 and below the client can return a real ID without the permission. Do not answer "no advertising ID" without first confirming RevenueCat's behaviour for 10.20 and rechecking `./gradlew :app:dependencies`; the conservative answer is to declare it. Excluding the module is an alternative only after confirming RevenueCat guards for its absence.

  Record purpose per identifier (App functionality; Analytics for Observe; Fraud prevention, security, and compliance for the referral install ID), the encrypted-in-transit answer (all calls are HTTPS), and the sharing answer after legal review. Do not claim the data is optional or deletable unless the in-app control really does that.
- [ ] **Purchase history** and **User IDs** — review whether the RevenueCat app user ID and the GitHub-derived `hostUserId` it can embed also require declaration under those categories.
- [ ] Before submitting the next Play release, diff the Data safety form against `./gradlew :app:dependencies` output for new SDKs that transmit identifiers; Play's detection runs against the uploaded bundle, not the form's intent.
- [ ] Record the retention statement: diagnostics are deleted after 90 days, up to 120 days in monthly deletion batches; aggregate counters are retained for 13 months.
- [ ] Confirm the Play declaration does not describe any per-user record, because none exists.

## 5. Claims that must not appear

- [ ] No statement that the app collects no analytics, no identifiers, or no device identifiers. Telemetry, referral, RevenueCat, and Firebase flows all transmit an identifier.
- [ ] No statement that turning telemetry off deletes previously recorded counters or retracts already published totals.
- [ ] No statement that the app receives no error data. Unhandled JavaScript errors are captured automatically once the diagnostics SDK loads.
- [ ] No categorical statement that the install-scoped identifier is or is not personal data/PII without operator legal review.
- [ ] No statement that Expo or Cloudflare receive no data; both process the disclosed data as service providers, and third-party transfer classification must be reviewed.
- [ ] No statement that the Cloudflare WAF rule is active without verifying production configuration.
- [ ] No statement that the published statistics count users or unique users. They count client-reported events.

## 6. Evidence to keep with the release

- [ ] Screenshot or export of the completed App Privacy questionnaire.
- [ ] Screenshot or export of the completed Play Data safety form.
- [ ] Screenshot of the Settings telemetry control in the submitted build.
- [ ] Output of `node scripts/privacy-disclosure-assertions.mjs` for the policy revision that shipped.
- [ ] Date, build number, and the operator who completed each console step.
