import React from "react";

export interface NotchedSlotProps {
  children: React.ReactNode;
  state?: "default" | "focus" | "error" | "success";
  disabled?: boolean;
  className?: string;
  innerClassName?: string;
}

/**
 * Soft rounded inset input wrapper matching Juro's calm parchment aesthetic.
 */
export const NotchedSlot: React.FC<NotchedSlotProps> = ({
  children,
  state = "default",
  disabled = false,
  className = "",
  innerClassName = "",
}) => {
  const borderBg =
    state === "error"
      ? "border-[#B83338] focus-within:border-[#C83E43]"
      : state === "success"
      ? "border-[#267347] focus-within:border-[#267347]"
      : "border-[#3B2314] dark:border-[#4A3628] focus-within:border-[#E86A17]";

  return (
    <div
      className={`group rounded-[7px] border-2 bg-[#EFE4CE] dark:bg-[#141210] shadow-[inset_0_2px_0_rgba(59,35,20,0.1)] focus-within:bg-[#FAF3E3] dark:focus-within:bg-[#1C1917] transition-colors duration-120 ${borderBg} ${
        disabled ? "opacity-55" : ""
      } ${className}`}
    >
      <div className={`w-full flex items-center ${innerClassName}`}>
        {children}
      </div>
    </div>
  );
};
