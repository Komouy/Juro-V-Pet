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
      "bg-[#FAF3E3] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:bg-[#1C1917] dark:border-[#4A3628]",
    warm:
      "bg-[#FFF5E2] border border-[#3B2314]/70 border-t-[3px] border-t-[#E86A17] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:bg-[#231E1A] dark:border-[#4A3628] dark:border-t-[#E86A17]",
    inset:
      "bg-[#EDE3CE] border border-[#3B2314]/45 shadow-[inset_0_1px_0_rgba(59,35,20,0.06)] dark:bg-[#141210] dark:border-[#3B2D24]",
    wood:
      "bg-[#EFE4CE] border border-[#3B2314]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] dark:bg-[#1C1713] dark:border-[#4A3628]",
    stone:
      "bg-[#2F2A27] border border-[#171412] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]",
  };

  const shadowStyles = {
    sm: "shadow-[0_2px_0_rgba(36,20,9,0.28)] dark:shadow-[0_2px_0_rgba(0,0,0,0.5)]",
    md: "shadow-[0_2.5px_0_rgba(36,20,9,0.34)] dark:shadow-[0_2.5px_0_rgba(0,0,0,0.55)]",
    lg: "shadow-[0_3px_0_rgba(36,20,9,0.4)] dark:shadow-[0_3px_0_rgba(0,0,0,0.6)]",
  };

  return (
    <div
      className={`
        p-4 relative rounded-[9px]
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
