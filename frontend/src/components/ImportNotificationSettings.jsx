import { useEffect, useState } from "react";
import api from "../services/api";
import Card from "./ui/Card";

const supportsPush = window.isSecureContext &&
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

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

  useEffect(() => {
    if (!supportsPush) return;

    let active = true;
    async function setup() {
      try {
        const worker = await navigator.serviceWorker.register("/import-notifications.js");
        const registration = worker.active ? worker : await navigator.serviceWorker.ready;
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
  }, []);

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
          Get an alert with the day’s net trading P&amp;L after each trade import, including imports from other devices.
        </p>
        <p className="text-sm text-white/58">
          On iPhone, use Add to Home Screen, then open tradingStats from the new icon and return here.
        </p>
        {!supportsPush ? (
          <p role="status" className="text-sm text-white/58">Push notifications are unavailable in this browser.</p>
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
