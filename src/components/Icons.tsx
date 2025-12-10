const IconBase = ({
  d,
  className,
  fill = "none",
  title,
}: {
  d: string;
  className?: string;
  fill?: string;
  title?: string;
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill={fill}
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden={!title}
    aria-label={title}
    role={title ? "img" : "presentation"}
  >
    <path d={d} />
  </svg>
);

export const UserIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"
    className={className}
  />
);

export const HomeIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
    className={className}
  />
);

export const SearchIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M21 21l-4.35-4.35 M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"
    className={className}
  />
);

export const SendIcon = ({ className }: { className?: string }) => (
  <IconBase d="M22 2L11 13 M22 2l-7 20-4-9-9-4 20-7z" className={className} />
);

export const SparklesIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z"
    className={className}
  />
);

export const BriefcaseIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M20 7h-3V4a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v3H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z M9 4h6v3H9V4z"
    className={className}
  />
);

export const HeartIcon = ({
  className,
  fill,
}: {
  className?: string;
  fill?: string;
}) => (
  <IconBase
    d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
    className={className}
    fill={fill}
  />
);

export const XIcon = ({ className }: { className?: string }) => (
  <IconBase d="M18 6L6 18 M6 6l12 12" className={className} />
);

export const CheckCircleIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4L12 14.01l-3-3"
    className={className}
  />
);

export const TargetIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
    className={className}
  />
);

export const UsersIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75"
    className={className}
  />
);

export const TerminalIcon = ({ className }: { className?: string }) => (
  <IconBase d="M4 17l6-6-6-6 M12 19h8" className={className} />
);

export const ChevronDownIcon = ({ className }: { className?: string }) => (
  <IconBase d="M6 9l6 6 6-6" className={className} />
);

export const ChevronLeftIcon = ({ className }: { className?: string }) => (
  <IconBase d="M15 18l-6-6 6-6" className={className} />
);

export const DocumentIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8"
    className={className}
  />
);

export const PlusIcon = ({ className }: { className?: string }) => (
  <IconBase d="M12 5v14 M5 12h14" className={className} />
);

export const MenuIcon = ({ className }: { className?: string }) => (
  <IconBase d="M3 12h18 M3 6h18 M3 18h18" className={className} />
);

export const ClockIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M12 6v6l4 2 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"
    className={className}
  />
);

export const HistoryIcon = ({ className }: { className?: string }) => (
  <IconBase d="M3 3v5h5 M3.05 13A9 9 0 1 0 6 5.3L3 8" className={className} />
);

export const BrainIcon = ({ className }: { className?: string }) => (
  <IconBase
    d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"
    className={className}
  />
);
