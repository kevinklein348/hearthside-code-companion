import { cn } from "@/lib/utils";

export function NodusLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("size-7 shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="7"
        className="fill-card stroke-border"
        strokeWidth="1.5"
      />
      <path
        d="M18 7.5L27 12.75V23.25L18 28.5L9 23.25V12.75L18 7.5Z"
        className="stroke-primary"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M18 12.5V23.5M12.8 15.5L23.2 20.5M23.2 15.5L12.8 20.5"
        className="stroke-primary/65"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="2.75" className="fill-primary" />
    </svg>
  );
}
