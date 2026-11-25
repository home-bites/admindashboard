import React from "react";
import { Link } from "react-router-dom";

const COLOR_VARIANTS = {
  emerald: {
    bg: "bg-[#EAF3EC]",
    text: "text-[#245B43]",
    border: "border-[#245B43]/20",
  },
  forest: {
    bg: "bg-[#EAF3EC]",
    text: "text-[#245B43]",
    border: "border-[#245B43]/20",
  },
  amber: {
    bg: "bg-[#FEF3C7]",
    text: "text-[#B45309]",
    border: "border-[#B45309]/20",
  },
  gold: {
    bg: "bg-[#F7F3E9]",
    text: "text-[#B38A48]",
    border: "border-[#B38A48]/25",
  },
  rose: {
    bg: "bg-[#FFEBEE]",
    text: "text-[#C62828]",
    border: "border-[#C62828]/20",
  },
  sky: {
    bg: "bg-[#E3F2FD]",
    text: "text-[#1565C0]",
    border: "border-[#1565C0]/20",
  },
  slate: {
    bg: "bg-[#F1F3F0]",
    text: "text-[#202820]",
    border: "border-[#E1E6E0]",
  },
};

export const KPICard = ({
  title,
  value,
  icon,
  trend = null,
  trendText = "",
  variant = "forest",
  to = null,
  onClick = null,
  subtext = null,
}) => {
  const color = COLOR_VARIANTS[variant] || COLOR_VARIANTS.forest;
  const isPositive = trend && !trend.startsWith("-");

  const Content = (
    <div className={`p-4 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle hover:shadow-card hover:border-[#CDD4CB] transition-all group ${to || onClick ? "cursor-pointer" : ""}`}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#657067]">
            {title}
          </p>
          <h3
            className="text-2xl font-bold text-[#202820] tracking-tight tabular-nums"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {value}
          </h3>
        </div>

        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color.bg} ${color.text} border ${color.border} group-hover:scale-105 transition-transform`}>
          <span className="material-symbols-outlined text-[20px]">
            {icon}
          </span>
        </div>
      </div>

      {(trend !== null || subtext) && (
        <div className="mt-3 pt-2.5 border-t border-[#F1F3F0] flex items-center justify-between text-xs">
          {trend !== null ? (
            <div className="flex items-center gap-1.5">
              <span className={`inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded ${isPositive ? "text-[#2E7D32] bg-[#E8F5E9]" : "text-[#C62828] bg-[#FFEBEE]"}`}>
                <span className="material-symbols-outlined text-[12px] mr-0.5">
                  {isPositive ? "trending_up" : "trending_down"}
                </span>
                {trend}
              </span>
              {trendText && (
                <span className="text-[#929A93] font-medium text-[11px]">
                  {trendText}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[#929A93] text-[11px] font-medium">
              {subtext}
            </span>
          )}

          {to && (
            <span className="material-symbols-outlined text-[#929A93] group-hover:text-[#245B43] group-hover:translate-x-0.5 transition-all text-[15px]">
              arrow_forward
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (to) {
    return <Link to={to} className="block">{Content}</Link>;
  }

  if (onClick) {
    return <div onClick={onClick} className="block">{Content}</div>;
  }

  return Content;
};

export default KPICard;
