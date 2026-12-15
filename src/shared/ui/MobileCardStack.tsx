import { Children, type ReactNode } from "react";
import { useMobileCardStack } from "../hooks/useMobileCardStack";

export function MobileCardStack({
  enabled,
  className,
  children,
}: {
  enabled: boolean;
  className: string;
  children: ReactNode;
}) {
  const ref = useMobileCardStack(enabled);
  return (
    <div
      ref={ref}
      className={className + (enabled ? " mobile-card-stack" : "")}
    >
      {enabled
        ? Children.map(children, (child) => (
            <div className="card-stack-item">{child}</div>
          ))
        : children}
    </div>
  );
}
