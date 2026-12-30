# Safe Street

Community incident reporting and opt-in walk sharing for Android and iOS. Built with Expo SDK 58, Expo Router, React Native, TypeScript, NativeWind, Redux Toolkit and Supabase.

## Quick start

Use Node 24.3 or later in the 24.x series, npm and the existing Supabase project. Android Studio is optional.

```bash
git clone --branch fix/complete-safe-street https://github.com/ritishBhatoye/safe-street-mobile-app.git
cd safe-street-mobile-app
npm ci
cp -n .env.example .env
```

Set the Supabase HTTPS URL and public anon/publishable key in `.env`. Never put a service-role key in the mobile app.

1. The existing Safe Street project already has the secure walk and incident migration. Do not apply the old setup SQL or patch to it.
2. For another project, obtain the private schema and migration history from the maintainer. Test on staging before connecting the app.
3. Configure the **Reset Password** email template using `email-templates/password-reset.html` (six-digit token), email confirmation, and allowed OAuth callback URLs. Enable Google/Apple providers only after configuring their credentials and redirect URLs.
4. Pair using **Share my watcher code** on the watcher’s profile. Confirm the code privately with the intended person. A verified Google identity or verified phone can also be used. Auto-confirmed email and editable profile phone fields do not prove ownership.
5. The linked project has the authenticated walk-notifications function and database queue. Keep the private migration history with your database backups. A new project also needs the PostGIS functions, access policies, pg_cron and pg_net jobs before deploying the function.
6. Set an optional regional emergency number in `.env` only for the intended country. Otherwise the app provides contact management and a user-controlled location share sheet.

```bash
npm run android
# or, on macOS
npm run ios
```

For JavaScript development use `npm start`. Native maps and notifications should be tested in a development build, not assumed to work in Expo Go. The current native map and pager dependencies do not implement a full web app; browser support is not part of this mobile release.

## Checks

```bash
npm run type-check
npm run lint
npm test
npx expo export --platform android --platform ios
```

## Maps

Android and iOS use MapLibre Native with the public OpenFreeMap Liberty style. No Google Maps key or billing profile is required. Rebuild the native app after upgrading. The map needs internet and the public service has no uptime guarantee. Requests expose the network address and viewed tile area to the provider. Pins, walk routes and accuracy circles are rendered locally over the map. Include this data flow in the privacy notice.

## Walk sharing and incident alerts

Select a destination, ETA and trusted watchers. Adjust the line on the map to follow the path you plan to walk. Straight segments connect your points. Safe Street gives no navigation or route safety guarantee. Choose background sharing for screen-off updates. With foreground access alone, keep the walk open. Android uses a foreground service and iOS shows a location indicator. Force-stop, battery restrictions, network loss and location settings can interrupt updates.

The server checks monitored walks against the planned path. The current defaults allow 200 m plus reported accuracy for deviation, with more than 30 seconds outside the corridor, five minutes for a prolonged stop and 15 minutes beyond ETA. Gaps over 90 seconds reset movement timers. The overdue check can run without GPS. These defaults need outdoor calibration. SOS alerts target selected watchers. The app does not dispatch emergency services or automatically message every emergency contact.

Profile lets you opt into nearby reports within 1, 3, 5 or 10 km of a saved area. The centre is rounded to three decimal places. It stays fixed until updated. Turning alerts off removes the subscription. Push uses the latest registered device per account. The server queues events, retries failures and checks receipts. Delivery is best effort.

Offline reporting keeps up to five encrypted drafts per account. Reconnecting retries drafts up to 24 hours old using stable report IDs. Check pending items before discarding them. Walk creation needs a live connection. Home scores and hotspots reflect recent reports and cannot establish whether an area is safe.

## Release checks

This branch is a release candidate for testing. It has no physical-device sign-off.

### £0 Android test build

Use local builds only. Keep Firebase on Spark with no billing account. Use Expo for push transport only. Do not upgrade services, enter payment details, switch on overages or add a new provider without checking its free terms and receiving separate permission for any costs. Check the existing Supabase plan in the project dashboard. If free quotas are insufficient, pause expansion and reassess safety. Never silently reduce tracking frequency or discard alerts to stay within limits.

On macOS with Homebrew, run the following from a clean checkout after npm ci. The helper installs Temurin 21 if needed, Android command-line tools and the SDK components for this branch. Review the licences when prompted. This still needs disk space for the NDK, build tools and Gradle cache.

```bash
bash scripts/android-tools-mac.sh
npm run apk:check
```

For manual setup, install JDK 21, set ANDROID_HOME and use sdkmanager with platform-tools, platforms;android-37, build-tools;37.0.0, ndk;27.1.12297006 and cmake;3.30.5.

1. In [Firebase](https://console.firebase.google.com/) register the Android app as com.anonymous.safestreet. Skip Analytics. Download the Android client google-services.json to a private location outside the repo. Put its absolute path in GOOGLE_SERVICES_JSON in .env. Set the Supabase HTTPS origin and public publishable or anon key. Never include service-role or admin credentials.
2. Follow the [FCM v1 dashboard instructions](https://docs.expo.dev/push-notifications/fcm-credentials/) for the Expo project identified in app.json. Verify project ownership before uploading the matching FCM service account credential directly to Expo's credentials manager. Keep that credential out of chat, source control, the client and .env. Do not start a cloud build. A client file alone does not enable server delivery.
3. Run npm run apk:check again. It checks files and settings locally. An existing android folder from another build must be backed up and moved aside or use a fresh checkout. Run npm run apk. The build uses one Gradle worker, one native build job, a 2 GiB JVM heap limit, and the ARM64 ABI. Only install the verified output at dist/SafeStreet-arm64-test.apk. Ignore intermediate Android build files. Back up ~/.safe-street-test privately for updates to the test installation. Never use this test key for publication.
4. Install on ARM64 test phones using the system installer or adb install -r dist/SafeStreet-arm64-test.apk. Record the SHA-256, device model, Android version and settings. No code is sent to a cloud build service. The local APK disables Sentry uploads and uses a local recovery screen.
5. Review email auto-confirmation, authentication redirects, OTP delivery, compromised-password controls, PostGIS permissions, retention, consent, the dependency audit and store policies before release.

### Safety verification record

The last local build attempt was blocked by missing Firebase client configuration, Android SDK and Java compiler. No signed APK or physical evidence is available from that attempt. All device rows below remain unverified. Test with consenting accounts only, in a safe setting. Never use an actual emergency or call emergency services as a test.

| Requirement | Evidence so far | Required physical check |
| --- | --- | --- |
| Background and locked GPS | Background handler tests | Compare watcher timestamps while moving with app minimised, then screen locked for at least 15 minutes each. Log gaps and accuracy. Repeat in battery saver and after permission revocation. Confirm end and logout stop sharing. |
| Deviation and stops | Controlled server checks | Follow a planned path, cross the deviation threshold, return, stop and resume. Verify alerts, deduplication, false positives and the overdue case. |
| SOS and notifications | Two-account database smoke test only | Use Profile → Send me a test and Check receipt. Confirm actual display, sound, timestamps, tap destination and SOS visibility on a separate locked phone. Repeat with denied notifications and lost connectivity. |
| Map and navigation | Style and tile fetched | Pan, tap a report, drag the location pin, plan a path and return from every screen. Check behaviour without network. No turn-by-turn navigation is provided. |
| Battery | No device measurement | Compare two unplugged runs of equal duration on the same phone and route, one idle baseline and one tracked. Record percentage points per hour, heat, GPS gaps and Android battery usage. Repeat before drawing conclusions. |
| Authentication and privacy | Anonymous walks and profiles requests returned 401. Public app tables had RLS enabled. | Test password recovery, account switching, expired sessions, an unrelated user and locked-screen disclosure. Confirm only selected watchers receive current data. |

## Verification matrix

All 35 issues remain open pending acceptance evidence. Automated tests use native boundary substitutes. Live account checks used Supabase clients. Database scenarios used controlled inputs and rollback. None of these exercise a phone.

| Issue | Evidence or implementation | Outstanding acceptance check |
| --- | --- | --- |
| #15 | Focus and resume refresh tested | Keyboard, registration routing, input contrast, bottom insets and refresh after posting |
| #19 | Two-account walk and server movement checks | Outdoor route, stationary period, watcher push and overdue alert |
| #24 | Password recovery flow | Real email, expiry, reset and new login |
| #25 | Live sign-out and sign-in | Back navigation, token cleanup and account switch |
| #26 | Dashboard queries and refresh | Empty, populated and slow load |
| #27 | Direct quick actions | Open each destination and return |
| #28 | Score bounds and recency tested | Cross-check dashboard against area reports |
| #29 | Invalid fields and zero coordinates tested | Submit all steps and verify new report across screens |
| #30 | Coordinate parsing tested | Drag pin, search and deny GPS |
| #31 | Server filtering and search checked | Pagination, ordering, duplicate prevention and refresh |
| #32 | Detail fetch by ID | Share, bookmark, flag, confirm and open a removed item |
| #33 | Live start and input tests | Geocode, route editing and watcher selection |
| #34 | Background handler tests and live sample | Lock phone, verify successive fresh locations and stop |
| #35 | Second account read and access checks | Live map, stale indicator and unrelated account denial |
| #36 | Duration tests and live completion | Open historical details for completed and cancelled walks |
| #37 | Test SOS read by watcher | Confirm prompt, timely push and alert state |
| #38 | Coordinate format tests | Pan, zoom, recenter and tap pins on both platforms |
| #39 | Hotspot counts tested | Compare overlays at multiple zoom levels |
| #40 | Profile and watcher code | Refresh and switch accounts |
| #41 | Camera and gallery upload flow | Permission denial, edit and reload avatar and bio |
| #42 | Phone validation, default and contact limit checks | Add, edit, delete and confirm dial intent |
| #43 | Report and walk counts | Reconcile after new activity |
| #44 | Registration guard and receipt logic tests | Permit, deny, restore and receive a real self-test |
| #45 | Notification tap and SOS record tests | Start, alert, complete and cancel with app closed and open |
| #46 | Subscription range checks | Second user posts inside and outside radius, verify opt-out |
| #47 | Account-specific retry and deduplication tested | Airplane mode, restart, reconnect and discard |
| #48 | Permission gating tested | Revoke during walk, recover via settings and check fallback |
| #49 | Resume listener tests | Force quit, restore session and detect stale tracking |
| #50 | Database rejected concurrent starts | Race two clients and watch multiple walks |
| #51 | Form and geographic validation tests | Exercise every field and server rejection message |
| #52 | Rotation and scrolling changes | Small phone, tablet, rotation and enlarged fonts |
| #53 | Accessibility improvements | VoiceOver, TalkBack, contrast and touch targets |
| #54 | Loading and error states | Throttle network, retry and double-tap actions |
| #55 | Secure session migration and interrupted write tests | Expired session, protected links and revoked credentials |
| #56 | Watcher restrictions and account isolation checks | Check storage policies, lock-screen content and telemetry |
