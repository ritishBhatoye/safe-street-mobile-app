import * as Sentry from "@sentry/react-native";
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
if (dsn && !__DEV__) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    enableAutoSessionTracking: true,
    debug: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend(event) {
      // Do not forward coordinates, report contents, credentials or user-supplied messages.
      delete event.user;
      delete event.request;
      delete event.extra;
      delete event.breadcrumbs;
      delete event.message;
      delete event.logentry;
      delete event.transaction;
      for (const exception of event.exception?.values ?? []) {
        exception.value = "Safe Street application error";
        for (const frame of exception.stacktrace?.frames ?? []) delete frame.vars;
      }
      return event;
    },
  });
}
export const monitorRoot = dsn && !__DEV__ ? Sentry.wrap : <T>(component: T) => component;
