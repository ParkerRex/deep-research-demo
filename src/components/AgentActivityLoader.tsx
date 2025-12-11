"use client";

import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

const STEPS = [
  { id: 1, text: "Initializing deep research agent..." },
  { id: 2, text: "Scanning public records & deed history..." },
  { id: 3, text: "Analyzing neighborhood appreciation trends..." },
  { id: 4, text: "Identifying off-market opportunities..." },
  { id: 5, text: "Compiling comprehensive dossier..." },
];

export function AgentActivityLoader({
  onComplete,
}: {
  onComplete?: () => void;
}) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (currentStep < STEPS.length) {
      const timeout = setTimeout(() => {
        setCurrentStep((prev) => prev + 1);
      }, 1200); // 1.2s per step for dramatic effect
      return () => clearTimeout(timeout);
    } else {
      if (onComplete) {
        // distinct pause at the end before finishing
        setTimeout(onComplete, 800);
      }
    }
  }, [currentStep, onComplete]);

  return (
    <div className="w-full max-w-md mx-auto p-6 bg-white rounded-xl shadow-2xl border border-gray-100">
      <div className="flex items-center gap-3 mb-6 border-b border-gray-100 pb-4">
        <div className="relative">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
          <div className="absolute inset-0 w-3 h-3 bg-green-500 rounded-full animate-ping opacity-75" />
        </div>
        <h3 className="text-lg font-serif font-medium text-gray-900">
          Agent Working
        </h3>
      </div>

      <div className="space-y-4">
        {STEPS.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;

          return (
            <div
              key={step.id}
              className={`flex items-center gap-3 transition-all duration-500 ${
                isCompleted || isCurrent
                  ? "opacity-100 translate-x-0"
                  : "opacity-30 translate-x-2"
              }`}
            >
              <div className="shrink-0">
                {isCompleted ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : isCurrent ? (
                  <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                ) : (
                  <Circle className="w-5 h-5 text-gray-300" />
                )}
              </div>
              <span
                className={`text-sm ${
                  isCurrent ? "font-medium text-blue-700" : "text-gray-600"
                }`}
              >
                {step.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
