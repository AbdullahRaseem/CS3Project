import { Capacitor } from "@capacitor/core";
import { App as NativeApp } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

export const isNative = Capacitor.isNativePlatform();

export function hideSplash() {
  if (!isNative) return;
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  SplashScreen.hide().catch(() => {});
}

// Android's Back button closes an open sheet, then steps back through pages, then leaves the app.
export function listenForBackButton() {
  if (!isNative) return () => {};
  const handle = NativeApp.addListener("backButton", ({ canGoBack }) => {
    const sheet = [...document.querySelectorAll("dialog[open]")].at(-1);
    if (sheet) sheet.dispatchEvent(new Event("cancel", { cancelable: true }));
    else if (canGoBack) window.history.back();
    else NativeApp.minimizeApp();
  });
  return () => { handle.then((listener) => listener.remove()); };
}

// Android shrinks the page for the keyboard. iOS draws the keyboard on top, so index.css uses its height as bottom space.
export function trackKeyboard() {
  if (!isNative) return;
  const root = document.documentElement;
  const drawnOnTop = Capacitor.getPlatform() === "ios";
  Keyboard.addListener("keyboardWillShow", ({ keyboardHeight }) => {
    if (drawnOnTop) root.style.setProperty("--keyboard-height", keyboardHeight + "px");
    root.classList.add("keyboard-open");
    requestAnimationFrame(() => {
      const field = document.activeElement;
      const visibleBottom = window.innerHeight - (drawnOnTop ? keyboardHeight : 0) - 12;
      if (field?.getBoundingClientRect().bottom > visibleBottom) field.scrollIntoView({ block: "center" });
    });
  }).catch(() => {});
  Keyboard.addListener("keyboardWillHide", () => {
    root.classList.remove("keyboard-open");
    root.style.removeProperty("--keyboard-height");
  }).catch(() => {});
}

export function listenForLinks(onOpen) {
  if (!isNative) return () => {};
  const handle = NativeApp.addListener("appUrlOpen", ({ url }) => onOpen(url));
  NativeApp.getLaunchUrl().then((launch) => { if (launch?.url) onOpen(launch.url); }).catch(() => {});
  return () => { handle.then((listener) => listener.remove()); };
}

export function tapFeedback() {
  if (isNative) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function alertFeedback() {
  if (isNative) Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  else navigator.vibrate?.([180, 90, 180]);
}

const restAlertId = 1;
let restAlertAt = 0;

// The page's own timers stop while the phone is locked, so the system delivers the rest alert.
export async function scheduleRestAlert(until) {
  if (!isNative) return;
  restAlertAt = until;
  try {
    let { display } = await LocalNotifications.checkPermissions();
    if (display.startsWith("prompt")) ({ display } = await LocalNotifications.requestPermissions());
    // The rest may have been skipped or changed while the permission question was open.
    if (display !== "granted" || restAlertAt !== until || until <= Date.now()) return;
    await LocalNotifications.schedule({ notifications: [{
      id: restAlertId, title: "Rest is over", body: "Start your next set.", schedule: { at: new Date(until), allowWhileIdle: true },
    }] });
  } catch {
    // The in-app timer still works without notifications.
  }
}

export function cancelRestAlert() {
  if (!isNative) return;
  restAlertAt = 0;
  LocalNotifications.cancel({ notifications: [{ id: restAlertId }] }).catch(() => {});
  LocalNotifications.removeAllDeliveredNotifications().catch(() => {});
}

// Opens the system share menu, or copies the link when there isn't one.
export async function shareLink({ title, text, url }) {
  try {
    if (isNative) {
      await Share.share({ title, text, url });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return "shared";
    }
  } catch (error) {
    if (error.name === "AbortError" || /cancel/i.test(error.message ?? "")) return "cancelled";
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
