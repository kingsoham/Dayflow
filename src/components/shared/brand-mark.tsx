import { cn } from "@/lib/utils";

export function BrandMark({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 7.5h10" />
          <path d="M4 12h16" />
          <path d="M4 16.5h7" />
          <circle cx="18" cy="16.5" r="2" fill="var(--accent)" stroke="none" />
        </svg>
      </div>
      {!collapsed && (
        <span className="text-[14px] font-semibold tracking-[-0.02em] text-foreground">
          DAYFLOW
        </span>
      )}
    </div>
  );
}
