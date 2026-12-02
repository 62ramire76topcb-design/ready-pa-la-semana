"use client";

import { SABOR_LOGO_SRC } from "@/lib/logo";
import clsx from "clsx";

export default function Logo({
  className,
  size = 40,
  showText = false,
  textClassName,
}: {
  className?: string;
  size?: number;
  showText?: boolean;
  textClassName?: string;
}) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SABOR_LOGO_SRC}
        alt="Sabor Meals"
        width={size}
        height={size}
        className="rounded-full object-cover shadow-sm bg-white"
        style={{ width: size, height: size }}
        onError={(e) => {
          const t = e.currentTarget;
          t.style.display = "none";
          const fallback = t.nextElementSibling as HTMLElement | null;
          if (fallback) fallback.style.display = "flex";
        }}
      />
      <span
        className="hidden items-center justify-center rounded-full bg-brand-600 text-white font-bold shadow"
        style={{ width: size, height: size, fontSize: size * 0.4 }}
      >
        S
      </span>
      {showText && (
        <span className={clsx("font-semibold tracking-tight", textClassName)}>
          Sabor Meals
        </span>
      )}
    </span>
  );
}
