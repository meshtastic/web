/**
 * Test doubles for code built on @meshtastic/web-sdk: a scripted Kotlin
 * client and an admin-request interceptor for it. They need no test runner;
 * the fake Web Serial and Web Bluetooth devices, which use vitest's `vi.fn`,
 * are in `@meshtastic/web-sdk/testing/browser-devices`.
 */

export {
  adminFailed,
  adminOk,
  FakeAdmin,
  FakeKmpClient,
  state,
} from "./fakeClient.ts";
export {
  type AdminInterceptor,
  type HeldSend,
  interceptAdmin,
} from "./adminInterceptor.ts";
