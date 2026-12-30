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
      "bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.78)] dark:bg-[#1C1917] dark:border-[#4A3628]",
    warm:
      "bg-[#FFF5E2] border-2 border-[#3B2314] border-t-[4px] border-t-[#E86A17] shadow-[inset_0_2px_0_rgba(255,255,255,0.75)] dark:bg-[#231E1A] dark:border-[#4A3628] dark:border-t-[#E86A17]",
    inset:
      "bg-[#EDE3CE] border-2 border-[#3B2314]/65 shadow-[inset_0_2px_0_rgba(59,35,20,0.08)] dark:bg-[#141210] dark:border-[#3B2D24]",
    wood:
      "bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.75)] dark:bg-[#1C1713] dark:border-[#4A3628]",
    stone:
      "bg-[#2F2A27] border-2 border-[#171412] text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.1)]",
  };

  const shadowStyles = {
    sm: "shadow-[0_3px_0_#241409] dark:shadow-[0_3px_0_#000000]",
    md: "shadow-[0_4px_0_#241409] dark:shadow-[0_4px_0_#000000]",
    lg: "shadow-[0_5px_0_#241409] dark:shadow-[0_5px_0_#000000]",
  };

  return (
    <div
      className={`
        p-3.5 relative rounded-[8px]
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
