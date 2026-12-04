import { useId, type ComponentProps, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The one look of a section heading. */
export function SectionTitle({ icon: Icon, iconClassName, className, children, ...props }:
  ComponentProps<"h2"> & { icon?: LucideIcon; iconClassName?: string }) {
  return (
    <h2 className={cn("flex items-center gap-2 t-section", className)} {...props}>
      {Icon && <Icon className={cn("size-4", iconClassName)} aria-hidden />}
      {children}
    </h2>
  );
}

/** A titled block of a page. */
export function Section({ title, icon, iconClassName, titleClassName, className, children }: {
  title: ReactNode;
  icon?: LucideIcon;
  iconClassName?: string;
  titleClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <SectionTitle id={id} icon={icon} iconClassName={iconClassName} className={titleClassName}>{title}</SectionTitle>
      {children}
    </section>
  );
}
