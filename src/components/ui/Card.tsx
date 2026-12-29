import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: "default" | "warm" | "inset" | "wood" | "stone";
  shadowOffset?: "sm" | "md" | "lg";
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = "default",
  shadowOffset = "md",
  className = "",
  ...props
}) => {
  const variantStyles = {
    default:
      "bg-[#FDFBF7] border-2 border-charcoal shadow-[inset_0_2px_0_rgba(255,255,255,0.72)] dark:bg-[#121216] dark:border-[#232328] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
    warm:
      "bg-[#FFF6EB] border-2 border-charcoal border-t-4 border-t-juro-orange shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] dark:bg-[#231F1D] dark:border-[#232328] dark:border-t-juro-orange dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
    inset:
      "bg-[#EFE9DC] border-2 border-charcoal/80 shadow-[inset_0_2px_0_rgba(24,24,27,0.1)] dark:bg-[#09090B] dark:border-[#232328] dark:shadow-[inset_0_2px_0_rgba(0,0,0,0.4)]",
    wood:
      "bg-[#F5EFE2] border-2 border-[#3E2411] shadow-[inset_0_2px_0_rgba(255,255,255,0.7)] dark:bg-[#1A1410] dark:border-[#4A3728]",
    stone:
      "bg-[#262321] border-2 border-[#18181B] text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.08)]",
  };

  const shadowStyles = {
    sm: "shadow-[0_2px_0_#18181B] dark:shadow-[0_2px_0_#000000]",
    md: "shadow-[0_3px_0_#18181B] dark:shadow-[0_3px_0_#000000]",
    lg: "shadow-[0_5px_0_#18181B] dark:shadow-[0_5px_0_#000000]",
  };

  return (
    <div
      className={`
        p-4 relative rounded-[8px]
        ${variantStyles[variant]}
        ${variant !== "inset" ? shadowStyles[shadowOffset] : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
};
