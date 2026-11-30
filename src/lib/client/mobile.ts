import { json } from "./workspace";
export function pushSupported() {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
export async function currentSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) || null;
}
async function registerSubscription(subscription: PushSubscription) {
  await json("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  });
}
function keyBytes(publicKey: string) {
  return Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
function matchesKey(subscription: PushSubscription, bytes: Uint8Array) {
  const key = subscription.options.applicationServerKey;
  return !key || (new Uint8Array(key).length === bytes.length &&
    new Uint8Array(key).every((value, index) => value === bytes[index]));
}
export async function syncPush(publicKey: string) {
  const subscription = await currentSubscription();
  if (!subscription || Notification.permission !== "granted" || !matchesKey(subscription, keyBytes(publicKey))) return false;
  await registerSubscription(subscription);
  return true;
}
export async function enablePush(publicKey: string) {
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("Allow notifications in your browser or phone settings.");
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const bytes = keyBytes(publicKey);
  let existing = await registration.pushManager.getSubscription();
  if (existing && !matchesKey(existing, bytes)) {
    await existing.unsubscribe();
    existing = null;
  }
  const subscription = existing || await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes,
  });
  try {
    await registerSubscription(subscription);
  } catch (error) {
    if (!existing) await subscription.unsubscribe();
    throw error;
  }
}
export async function testPush() {
  const subscription = await currentSubscription();
  if (!subscription) throw new Error("Enable notifications on this device first.");
  await json("/api/push/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
}
export async function disablePush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await json("/api/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  await subscription.unsubscribe();
}
