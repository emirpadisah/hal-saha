import * as React from "react";

import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        "h-11 w-full rounded-xl border border-[#D6DFD5] bg-white px-3 text-sm text-[#193126] outline-none transition focus:border-[#184E3B] focus:ring-2 focus:ring-[#184E3B]/20",
        className,
      )}
      {...props}
    />
  );
});

Input.displayName = "Input";
