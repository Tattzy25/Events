import { IconCheck } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export function OnboardingStepsBar({
  currentStep,
  step1Done,
  step2Done,
  step3Done,
  onNavigate,
}: {
  currentStep: 1 | 2 | 3;
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  onNavigate: (url: string) => void;
}) {
  const steps = [
    {
      num: 1 as const,
      title: "Connect Site",
      subtitle: "Paste 1 line of code",
      url: "/connect",
      done: step1Done,
    },
    {
      num: 2 as const,
      title: "Destinations",
      subtitle: "Sheets & webhooks",
      url: "/destination",
      done: step2Done,
    },
    {
      num: 3 as const,
      title: "Track Events",
      subtitle: "Pick actions & test",
      url: "/events",
      done: step3Done,
    },
  ];

  return (
    <nav
      aria-label="Setup steps"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {steps.map((step) => {
        const isCurrent = currentStep === step.num;
        return (
          <button
            key={step.num}
            type="button"
            onClick={() => onNavigate(step.url)}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
              isCurrent
                ? "border-primary bg-card"
                : "border-border bg-card/50 hover:bg-accent/50",
            )}
          >
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground"
                  : step.done
                    ? "border-green-500/50 bg-green-500/15 text-green-600 dark:text-green-400"
                    : "border-border text-muted-foreground",
              )}
            >
              {step.done && !isCurrent ? (
                <IconCheck className="size-4" />
              ) : (
                step.num
              )}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-tight">
                Step {step.num}: {step.title}
              </div>
              <div className="text-muted-foreground mt-0.5 truncate text-xs">
                {step.subtitle}
              </div>
            </div>
          </button>
        );
      })}
    </nav>
  );
}
