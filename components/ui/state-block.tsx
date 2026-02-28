import { cn } from "@/lib/utils";

type StateBlockVariant = "loading" | "error" | "empty";

const variantStyles: Record<StateBlockVariant, string> = {
  loading: "border-[#DDE7DC] bg-white text-[#5A7568]",
  error: "border-[#F4CBC7] bg-[#FFF6F5] text-[#B3261E]",
  empty: "border-[#DDE7DC] bg-white text-[#5A7568]",
};

interface StateBlockProps {
  variant: StateBlockVariant;
  message: string;
  className?: string;
}

export function StateBlock({ variant, message, className }: StateBlockProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 text-sm font-medium",
        variantStyles[variant],
        className,
      )}
      role={variant === "error" ? "alert" : "status"}
    >
      {message}
    </div>
  );
}
