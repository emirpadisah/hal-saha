import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-sm font-semibold text-[#16392C]", className)} {...props} />;
}

export function CardValue({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return <p className={cn("mt-1 text-2xl font-bold text-[#16392C]", className)} {...props} />;
}
