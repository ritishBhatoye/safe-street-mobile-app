# Safe Street

Community incident reporting and opt-in walk sharing for Android and iOS. Built with Expo SDK 54, Expo Router, React Native, TypeScript, NativeWind, Redux Toolkit and Supabase.

## Quick start

Prerequisites: Node.js 22 (20.19+ for Expo; Node 22+ for the test runner), npm, and a Supabase project. For native builds, install Android Studio or Xcode on macOS.

```bash
git clone --branch fix/complete-safe-street https://github.com/ritishBhatoye/safe-street-mobile-app.git
cd safe-street-mobile-app
npm ci
cp .env.example .env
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

1. Confirm ownership of the EAS project and choose final package and bundle identifiers before issuing keys. The current Android package is com.anonymous.safestreet and iOS defaults to it. Set IOS_BUNDLE_IDENTIFIER as needed.
2. Configure preview and production separately. Supply GOOGLE_SERVICES_JSON as a private EAS file variable. Configure FCM v1, APNs and platform signing credentials in EAS.
3. Create the safe-street Sentry project. Set EXPO_PUBLIC_SENTRY_DSN, SENTRY_ORG, SENTRY_PROJECT and private SENTRY_AUTH_TOKEN. Confirm a controlled release error arrives with readable source maps and no private data. Inspect native crash reports separately.
4. Review email auto-confirmation and enable verification before launch. Test email templates and redirects. Leave EXPO_PUBLIC_APPLE_AUTH disabled until Apple credentials work. Review data retention, reporting visibility, consent, terms, privacy policy and store disclosures. Review npm audit --omit=dev before release.
5. Build with eas build --platform android --profile preview and eas build --platform ios --profile preview. Install on registered test phones. Record build ID, device, OS, timestamps, expected and observed results and redacted screenshots on the relevant issue.
6. Use separate walker, watcher and unrelated accounts in staging. In Profile choose **Send me a test**, confirm the notification appears and use **Check receipt** after about 15 minutes. Provider acceptance alone cannot verify visible delivery. Repeat with each OS as walker and watcher, including screen lock, background, reconnect and denied permissions. Use test contacts only. Never place a test call to emergency services.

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
