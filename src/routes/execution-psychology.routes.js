const express = require("express");
const { z } = require("zod");
const prisma = require("../config/prisma");
const { authenticate } = require("../middleware/auth.middleware");
const asyncHandler = require("../middleware/async-handler");
const { imageUpload } = require("../middleware/upload.middleware");
const validate = require("../middleware/validate.middleware");
const { buildTradeWhere } = require("../services/trade.service");
const ApiError = require("../utils/ApiError");
const { detectImageType } = require("../utils/detectImageType");

const router = express.Router();
const defaultReasons = {
  MISSED: {
    FEAR: "Fear / hesitation",
    WAITED: "Waited for more confirmation",
    DISTRACTED: "Missed the trigger",
    RISK_LIMIT: "At a risk or position limit",
    TECHNICAL: "Platform or order issue",
    OTHER: "Other"
  },
  AVOIDED: {
    RULES: "Setup failed my rules",
    RISK_REWARD: "Risk/reward was inadequate",
    LIQUIDITY: "Spread or liquidity was poor",
    INVALIDATED: "Setup invalidated before entry",
    OTHER: "Other"
  }
};

const symbol = z.string().trim().min(1).max(20).transform((value) => value.toUpperCase());
const optionalField = (schema) => schema.or(z.literal("").transform(() => null)).optional();
const opportunitySchema = z.object({
  symbol,
  identifiedAt: z.string().datetime(),
  status: z.enum(["PENDING", "EXECUTED", "MISSED", "AVOIDED"]),
  tradeId: optionalField(z.string().cuid()),
  skipReason: optionalField(z.string()),
  missedOutcome: optionalField(z.enum(["WIN", "LOSS", "BREAKEVEN"])),
  missedMoveCents: optionalField(z.string().regex(/^-?\d{1,12}(?:\.\d{1,2})?$/)),
  fearScore: optionalField(z.coerce.number().int().min(1).max(10)),
  followedPlan: optionalField(z.enum(["true", "false"]).transform((value) => value === "true")),
  entryDelaySeconds: z.literal("").transform(() => null).or(z.coerce.number().int().min(0).max(2147483647)).optional(),
  triggerPrice: optionalField(z.string().regex(/^\d{1,14}(?:\.\d{1,4})?$/).refine((value) => Number(value) > 0)),
  notes: z.string().trim().max(20000).default(""),
  removeScreenshot: z.literal("true").optional()
});

const tradeFields = { id: true, symbol: true, side: true, entryDate: true, entryPrice: true };
const opportunityFields = {
  id: true,
  symbol: true,
  identifiedAt: true,
  status: true,
  trade: { select: tradeFields },
  skipReason: true,
  missedOutcome: true,
  missedMoveCents: true,
  fearScore: true,
  followedPlan: true,
  entryDelaySeconds: true,
  triggerPrice: true,
  notes: true,
  screenshotType: true
};

function scope(user) {
  return { userId: user.id, accountScope: user.activeAccountScope };
}

async function saveOpportunity(req, res) {
  const { status, tradeId, skipReason, missedOutcome, missedMoveCents, triggerPrice, entryDelaySeconds, removeScreenshot, ...fields } = req.validatedBody;
  const executed = status === "EXECUTED";
  const reasonOptions = defaultReasons[status];
  const estimatedMove = status === "MISSED" ? missedMoveCents ?? null : null;

  if (executed && !req.params.id) {
    throw new ApiError(400, "Taken setups are counted automatically from trade history.");
  }
  if (reasonOptions && !Object.hasOwn(reasonOptions, skipReason)) {
    const preset = skipReason && await prisma.opportunityReasonPreset.findUnique({
      where: { id: skipReason, userId: req.user.id, status },
      select: { id: true }
    });
    if (!preset) throw new ApiError(400, "Choose a reason for passing on the setup.");
  }

  if (executed && tradeId) {
    const trade = await prisma.trade.findFirst({
      where: { ...buildTradeWhere(req.user, { symbol: fields.symbol }), id: tradeId },
      select: { id: true }
    });
    if (!trade) throw new ApiError(400, "Choose an existing trade for this ticker and account.");
  }

  const data = {
    ...fields,
    identifiedAt: new Date(fields.identifiedAt),
    fearScore: fields.fearScore ?? null,
    followedPlan: fields.followedPlan ?? null,
    status,
    tradeId: executed ? tradeId || null : null,
    skipReason: reasonOptions ? skipReason : null,
    missedOutcome: estimatedMove == null
      ? status === "MISSED" ? missedOutcome ?? null : null
      : Number(estimatedMove) > 0 ? "WIN" : Number(estimatedMove) < 0 ? "LOSS" : "BREAKEVEN",
    missedMoveCents: estimatedMove,
    entryDelaySeconds: executed ? entryDelaySeconds ?? null : null,
    triggerPrice: executed ? triggerPrice ?? null : null,
    ...(req.file
      ? { screenshot: req.file.buffer, screenshotType: detectImageType(req.file.buffer) }
      : removeScreenshot && { screenshot: null, screenshotType: null })
  };
  const opportunity = req.params.id
    ? await prisma.executionOpportunity.update({
      where: { id: req.params.id, ...scope(req.user), ...(executed && { status: "EXECUTED" }) }, data, select: opportunityFields
    })
    : await prisma.executionOpportunity.create({
      data: { ...data, ...scope(req.user) }, select: opportunityFields
    });
  res.status(req.params.id ? 200 : 201).json({ success: true, data: opportunity });
}

router.use(authenticate);

router.get("/", asyncHandler(async (req, res) => {
  const [opportunities, presets, trades] = await Promise.all([
    prisma.executionOpportunity.findMany({
      where: scope(req.user),
      select: opportunityFields,
      orderBy: [{ identifiedAt: "desc" }, { id: "desc" }]
    }),
    prisma.opportunityReasonPreset.findMany({
      where: { userId: req.user.id },
      select: { id: true, label: true, status: true },
      orderBy: { label: "asc" }
    }),
    prisma.trade.findMany({
      where: buildTradeWhere(req.user),
      select: { id: true, entryDate: true }
    })
  ]);
  const reasons = { MISSED: { ...defaultReasons.MISSED }, AVOIDED: { ...defaultReasons.AVOIDED } };
  for (const { id, label, status } of presets) reasons[status][id] = label;
  res.json({ success: true, data: { opportunities, reasons, trades } });
}));

router.post("/reasons", validate(z.object({
  status: z.enum(["MISSED", "AVOIDED"]),
  label: z.string().trim().min(1).max(80)
})), asyncHandler(async (req, res) => {
  const { status, label } = req.validatedBody;
  const nameKey = label.toLowerCase();
  const existing = Object.entries(defaultReasons[status]).find(([, text]) => text.toLowerCase() === nameKey);
  if (existing) {
    return res.json({ success: true, data: { id: existing[0], label: existing[1] } });
  }
  const identity = { userId: req.user.id, status, nameKey };
  const preset = await prisma.opportunityReasonPreset.upsert({
    where: { userId_status_nameKey: identity },
    create: { ...identity, label },
    update: {},
    select: { id: true, label: true }
  });
  res.json({ success: true, data: preset });
}));

router.get("/trades", validate(z.object({ symbol }), "query"), asyncHandler(async (req, res) => {
  const trades = await prisma.trade.findMany({
    where: buildTradeWhere(req.user, req.validatedQuery),
    select: tradeFields,
    orderBy: [{ entryDate: "desc" }, { id: "desc" }]
  });
  res.json({ success: true, data: trades });
}));

router.get("/:id/screenshot", asyncHandler(async (req, res) => {
  const row = await prisma.executionOpportunity.findUnique({
    where: { id: req.params.id, ...scope(req.user) },
    select: { screenshot: true, screenshotType: true }
  });
  if (!row?.screenshot) throw new ApiError(404, "Screenshot not found.");
  res.set("Cache-Control", "private, no-store");
  res.type(row.screenshotType).send(Buffer.from(row.screenshot));
}));

router.post("/", imageUpload.single("screenshot"), validate(opportunitySchema), asyncHandler(saveOpportunity));
router.put("/:id", imageUpload.single("screenshot"), validate(opportunitySchema), asyncHandler(saveOpportunity));
router.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.executionOpportunity.delete({ where: { id: req.params.id, ...scope(req.user) } });
  res.status(204).end();
}));

module.exports = router;
