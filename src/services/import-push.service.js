const webPush = require("web-push");
const prisma = require("../config/prisma");
const env = require("../config/env");
const { marketDayKey, marketTime, shiftDay } = require("../utils/marketSession");
const { JOURNAL_COMMISSION_FIELDS } = require("./journal.service");
const { getTradeGrossPnl } = require("./trade.service");

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero"
});

const tradingDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC"
});

const importTimestamp = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});

function getPublicKey() {
  const { subject, publicKey, privateKey } = env.webPush;
  return subject && publicKey && privateKey ? publicKey : null;
}

function isPushEndpoint(value) {
  try {
    const url = new URL(value);
    const host = url.hostname;
    return url.href === value &&
      url.protocol === "https:" &&
      !url.port && !url.username && !url.password && !url.hash &&
      (host === "fcm.googleapis.com" ||
        host === "updates.push.services.mozilla.com" ||
        host.endsWith(".push.apple.com") ||
        host.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

async function sendToDevice(subscription, payload) {
  const { endpoint, userId, p256dh, auth } = subscription;

  if (!isPushEndpoint(endpoint)) {
    return;
  }

  try {
    await webPush.sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
      vapidDetails: env.webPush,
      TTL: 4 * 60 * 60,
      timeout: 4000
    });
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 410) {
      await prisma.pushSubscription.deleteMany({ where: { endpoint, userId, p256dh, auth } });
      return;
    }

    console.warn("Trade import push delivery failed", { status: error.statusCode });
  }
}

async function notifyTradeImport({ userId, accountScope, entryDates, importedAt }) {
  if (!getPublicKey() || entryDates.length === 0) {
    return;
  }

  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subscriptions.length === 0) {
    return;
  }

  const importedCounts = new Map();
  for (const entryDate of entryDates) {
    const day = marketDayKey(entryDate);
    importedCounts.set(day, (importedCounts.get(day) || 0) + 1);
  }

  const days = [...importedCounts.keys()].sort();
  const totals = new Map(days.map((day) => [day, 0]));
  const [trades, journalDays] = await prisma.$transaction([
    prisma.trade.findMany({
      where: {
        userId,
        accountScope,
        entryDate: {
          gte: marketTime(days[0], "00:00:00"),
          lt: marketTime(shiftDay(days.at(-1), 1), "00:00:00")
        }
      },
      select: { entryDate: true, grossPnl: true, netPnl: true }
    }),
    prisma.journalDay.findMany({
      where: { userId, accountScope, dayKey: { in: days } },
      select: {
        dayKey: true,
        ...Object.fromEntries(JOURNAL_COMMISSION_FIELDS.map((field) => [field, true]))
      }
    })
  ], { isolationLevel: "RepeatableRead" });

  for (const trade of trades) {
    const day = marketDayKey(trade.entryDate);
    if (totals.has(day)) {
      totals.set(day, totals.get(day) + getTradeGrossPnl(trade));
    }
  }

  for (const day of journalDays) {
    const fees = JOURNAL_COMMISSION_FIELDS.reduce((sum, field) => sum + Number(day[field]), 0);
    totals.set(day.dayKey, totals.get(day.dayKey) - Number(fees.toFixed(2)));
  }

  const { year, month, day: date, hour, minute } = Object.fromEntries(
    importTimestamp.formatToParts(importedAt).map(({ type, value }) => [type, value])
  );
  const importDay = `${year}-${month}-${date}`;
  const timestamp = `${hour}:${minute}, ${tradingDate.format(new Date(importDay))}`;
  const titlePrefix = accountScope === "LIVE" ? "Trading" : "Practice trading";
  const payloads = days.map((day) => {
    const count = importedCounts.get(day);
    const total = Number(totals.get(day).toFixed(2));
    const tradeCount = `${count} ${count === 1 ? "trade" : "trades"}`;
    const tradeDay = day === importDay ? "" : ` for ${tradingDate.format(new Date(day))}`;

    return JSON.stringify({
      title: `${titlePrefix}: ${currency.format(total)}`,
      body: `${timestamp} · ${tradeCount}${tradeDay}`,
      day
    });
  });

  await Promise.all(subscriptions.flatMap((subscription) =>
    payloads.map((payload) => sendToDevice(subscription, payload))
  ));
}

module.exports = { getPublicKey, isPushEndpoint, notifyTradeImport };
