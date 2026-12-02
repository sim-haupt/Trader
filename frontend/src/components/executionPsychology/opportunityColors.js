export const opportunityTone = {
  EXECUTED: "text-mint",
  MISSED: "text-amber",
  WIN: "text-mint",
  LOSS: "text-coral"
};

export function resultTone(value) {
  if (value > 0) return opportunityTone.WIN;
  if (value < 0) return opportunityTone.LOSS;
  return "text-mist";
}
