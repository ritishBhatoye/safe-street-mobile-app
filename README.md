# Safe Street

Community incident reporting and foreground walk sharing for Android and iOS. Built with Expo SDK 54, Expo Router, React Native, TypeScript, NativeWind, Redux Toolkit and Supabase.

## Quick start

Prerequisites: Node.js 22 (20.19+ for Expo; Node 22+ for the test runner), npm, and a Supabase project. For native builds, install Android Studio or Xcode on macOS.

```bash
git clone https://github.com/ritishBhatoye/safe-street-mobile-app.git
cd safe-street-mobile-app
npm ci
cp .env.example .env
```

Set the Supabase HTTPS URL and public anon/publishable key in `.env`. Never put a service-role key in the mobile app.

1. For a new Supabase project, apply `202612280001_safe_street.sql (provided separately in the private SafeStreet-Fixes patch)` using the SQL Editor or Supabase CLI.
2. **Existing databases:** back up first. Compare current schemas and policies to the migration on a separate staging project. It replaces legacy RLS policies on the listed app tables; it has not been run against your production database.
3. Configure the **Reset Password** email template using `email-templates/password-reset.html` (six-digit token), email confirmation, and allowed OAuth callback URLs. Enable Google/Apple providers only after configuring their credentials and redirect URLs.
4. Watchers can be invited using their verified account email or international verified phone number. A profile’s unverified phone alone is insufficient. Phone verification enrollment is not implemented in the mobile UI; confirmed email accounts work without it.
5. Deploy the push Edge Function using `supabase functions deploy walk-notifications` with the linked project; it authenticates the request server-side and reads tokens only under service-role access. Configure Expo EAS/APNs/FCM and test on actual phones. Push delivery is best effort, not guaranteed.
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

## Features

- Email sign-in, registration and password recovery; Google/Apple OAuth browser session flow.
- Community reports, nearby map, paginated report feed, detail sharing, device-local bookmarks and issue flagging.
- Profile avatar storage, personal emergency contacts and user-controlled sharing.
- Walk destination geocoding, foreground location sharing, watched walks, completion/cancellation and manual SOS alerts with authenticated access.
- Report-based dashboard indicators (not a guarantee of safety).

## Release limitations and acceptance checklist

This app is **not a replacement for emergency services**, does not dispatch responders, and cannot guarantee live tracking or push delivery. Keep the active walk screen open for sharing. Background tracking, automatic stop/deviation detection, and report-follow push notifications are not implemented. Map lines indicate straight-line direction, not navigable or safe routes.

Before release, test with two separate accounts on physical iOS and Android devices:
- Registration (including email confirmation), sign-in/sign-out, recovery and enabled OAuth providers.
- Profile/avatar uploads and contact CRUD, including storage access control.
- Incident creation at valid coordinates, nearby search, report feed/detail, flags and confirmation persistence.
- Start a walk with an independently verified watcher, check that an unrelated account cannot read it, check last-location timestamps and stale state, record an SOS, complete/cancel, and confirm notification behavior.
- Denied permissions, poor network, app closure, navigation, and account switching.
- Review public reporting/storage privacy, data retention, launch-region emergency contacts, legal terms and app-store policy readiness.

See `202612280001_safe_street.sql (provided separately in the private SafeStreet-Fixes patch)` for the canonical database schema. The older `SUPABASE_SETUP.txt` now points to this setup.
