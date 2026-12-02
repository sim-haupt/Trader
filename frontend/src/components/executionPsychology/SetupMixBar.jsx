import { trainingTarget } from "./metrics";

export default function SetupMixBar({ executionRate, showTarget = false, className = "" }) {
  return (
    <div aria-hidden="true" className={`relative h-1 min-w-0 bg-white/10 ${className}`}>
      {executionRate != null && (
        <div className="h-full bg-amber/65">
          <div className="h-full bg-mint/80" style={{ width: `${executionRate}%` }} />
        </div>
      )}
      {showTarget && (
        <span className="absolute -bottom-1 -top-1 w-px bg-white" style={{ left: `${trainingTarget}%` }} />
      )}
    </div>
  );
}
