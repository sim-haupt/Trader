CREATE TABLE IF NOT EXISTS "PushSubscription" (
  "endpoint" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS "PushSubscription_userId_idx" ON "PushSubscription"("userId");
