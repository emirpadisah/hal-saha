import * as React from "react";

import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "min-h-24 w-full rounded-xl border border-[#D6DFD5] bg-white px-3 py-2 text-sm text-[#193126] outline-none transition focus:border-[#184E3B] focus:ring-2 focus:ring-[#184E3B]/20",
        className,
      )}
      {...props}
    />
  );
});

Textarea.displayName = "Textarea";
