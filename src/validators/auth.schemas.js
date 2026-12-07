const { z } = require("zod");

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100)
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(100)
});

const sizingRuleSchema = z.object({
  riskBudgetCents: z.number().int().positive(),
  rows: z.array(z.object({
    maxStopCents: z.number().int().positive(),
    starter: z.number().int().positive(),
    add: z.number().int().nonnegative()
  })).min(1).refine(
    (rows) => rows.every((row, index) => index === 0 || row.maxStopCents > rows[index - 1].maxStopCents),
    "Maximum stop distances must increase in each row."
  )
});

const updateSettingsSchema = z.object({
  activeAccountScope: z.enum(["SIMULATOR", "LIVE"]).optional(),
  liveDataStartDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()]).optional(),
  positionSizing: z.object({ A: sizingRuleSchema, "A+": sizingRuleSchema }).optional()
});

module.exports = {
  registerSchema,
  loginSchema,
  updateSettingsSchema
};
