import { useEffect, useState } from "react";
import api from "../services/api";
import Card from "./ui/Card";

function getPushAvailabilityMessage() {
  if (!window.isSecureContext) {
    return "Open the HTTPS address for tradingStats to enable phone notifications.";
  }

  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isHomeScreenApp = navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;

  if (isAppleMobile && !isHomeScreenApp) {
    return "In Safari, tap Share → Add to Home Screen. Turn on Open as Web App if shown, then open tradingStats from the new Home Screen icon.";
  }

  if (!("serviceWorker" in navigator) || !("Notification" in window)) {
    return isAppleMobile
      ? "Phone notifications require iOS or iPadOS 16.4 or later and the tradingStats Home Screen app."
      : "Open tradingStats in a browser that supports Web Push to enable notifications.";
  }

  return "";
}

function decodePublicKey(key) {
  const padded = key.padEnd(Math.ceil(key.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded.replace(/-/g, "+").replace(/_/g, "/")), (char) =>
    char.charCodeAt(0)
  );
}

export default function ImportNotificationSettings() {
  const [device, setDevice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const availabilityMessage = getPushAvailabilityMessage();

  useEffect(() => {
    if (availabilityMessage) return;

    let active = true;
    async function setup() {
      try {
        const worker = await navigator.serviceWorker.register("/import-notifications.js");
        const registration = worker.active ? worker : await navigator.serviceWorker.ready;
        if (!registration.pushManager) {
          throw new Error("Web Push is unavailable for this installation of tradingStats.");
        }

        const subscription = await registration.pushManager.getSubscription();
        const { data } = await api.post("/push/status", { endpoint: subscription?.endpoint });

        if (active) {
          setDevice({ registration, ...data.data });
        }
      } catch (error) {
        if (active) setError(error.message);
      }
    }

    setup();
    return () => { active = false; };
  }, [availabilityMessage]);

  async function toggleNotifications() {
    setBusy(true);
    setError("");

    try {
      const { registration, publicKey, enabled } = device;
      if (enabled) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await api.delete("/push/subscription", { data: { endpoint: subscription.endpoint } });
          await subscription.unsubscribe().catch(() => {});
        }
      } else {
        // Ask before awaiting network or service worker work to preserve the tap on iOS.
        const permission = await window.Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("Allow notifications for tradingStats in your device settings.");
        }

        const previous = await registration.pushManager.getSubscription();
        if (previous) await previous.unsubscribe();
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodePublicKey(publicKey)
        });
        await api.put("/push/subscription", subscription.toJSON());
      }

      setDevice({ ...device, enabled: !enabled });
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="PHONE NOTIFICATIONS">
      <div className="space-y-4">
        <p className="text-sm text-white/58">
          See how much you gained or lost after fees on each trading day when trades are imported, even from another device.
        </p>
        {availabilityMessage ? (
          <p role="status" className="text-sm text-white/58">{availabilityMessage}</p>
        ) : !device ? (
          !error && <p role="status" className="text-sm text-white/58">Checking notification settings…</p>
        ) : device.enabled || device.publicKey ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleNotifications}
              disabled={busy}
              className="ui-button-solid px-4 py-2 text-sm disabled:opacity-50"
            >
              {busy ? "Saving…" : device.enabled ? "Disable on this device" : "Enable on this device"}
            </button>
            <span role="status" className="text-sm text-white/58">
              {device.enabled ? "On for this device" : "Off for this device"}
            </span>
          </div>
        ) : (
          <p role="status" className="text-sm text-white/58">Phone notifications are unavailable on this server.</p>
        )}
        {error && <p role="alert" className="text-sm text-coral">{error}</p>}
      </div>
    </Card>
  );
}
