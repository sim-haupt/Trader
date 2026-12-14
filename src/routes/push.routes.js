const express = require("express");
const { z } = require("zod");
const prisma = require("../config/prisma");
const asyncHandler = require("../middleware/async-handler");
const { authenticate } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { getPublicKey, isPushEndpoint, notifyFinishedDay } = require("../services/import-push.service");
const ApiError = require("../utils/ApiError");

const endpoint = z.string().max(2048).refine(isPushEndpoint);
const deviceSchema = z.object({ endpoint });
const subscriptionSchema = deviceSchema.extend({
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/)
  })
});

const router = express.Router();
router.use(authenticate);

router.post("/status", validate(deviceSchema.partial()), asyncHandler(async (req, res) => {
  const publicKey = getPublicKey();
  const { endpoint } = req.validatedBody;
  const subscription = endpoint && await prisma.pushSubscription.findUnique({
    where: { endpoint, userId: req.user.id },
    select: { endpoint: true }
  });

  res.json({ success: true, data: { publicKey, enabled: Boolean(subscription) } });
}));

router.post("/finish-day", asyncHandler(async (req, res) => {
  await notifyFinishedDay(req.user);
  res.json({ success: true });
}));

router.put("/subscription", validate(subscriptionSchema), asyncHandler(async (req, res) => {
  if (!getPublicKey()) {
    throw new ApiError(503, "Phone notifications are unavailable");
  }

  const { endpoint, keys } = req.validatedBody;
  const device = { userId: req.user.id, ...keys };
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, ...device },
    update: device
  });

  res.json({ success: true });
}));

router.delete("/subscription", validate(deviceSchema), asyncHandler(async (req, res) => {
  await prisma.pushSubscription.deleteMany({
    where: { endpoint: req.validatedBody.endpoint, userId: req.user.id }
  });

  res.json({ success: true });
}));

module.exports = router;
