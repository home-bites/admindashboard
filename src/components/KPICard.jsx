import React from "react";
import { Link } from "react-router-dom";

const COLOR_VARIANTS = {
  emerald: {
    bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500/20",
    ring: "focus:ring-emerald-500/30",
  },
  sky: {
    bg: "bg-sky-500/10 dark:bg-sky-500/20",
    text: "text-sky-600 dark:text-sky-400",
    border: "border-sky-500/20",
    ring: "focus:ring-sky-500/30",
  },
  amber: {
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    text: "text-amber-600 dark:text-amber-400",
    border: "border-amber-500/20",
    ring: "focus:ring-amber-500/30",
  },
  rose: {
    bg: "bg-rose-500/10 dark:bg-rose-500/20",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-500/20",
    ring: "focus:ring-rose-500/30",
  },
  purple: {
    bg: "bg-purple-500/10 dark:bg-purple-500/20",
    text: "text-purple-600 dark:text-purple-400",
    border: "border-purple-500/20",
    ring: "focus:ring-purple-500/30",
  },
  indigo: {
    bg: "bg-indigo-500/10 dark:bg-indigo-500/20",
    text: "text-indigo-600 dark:text-indigo-400",
    border: "border-indigo-500/20",
    ring: "focus:ring-indigo-500/30",
  },
};

export const KPICard = ({
  title,
  value,
  icon,
  trend = null,
  trendText = "",
  variant = "emerald",
  to = null,
  onClick = null,
  subtext = null,
}) => {
  const color = COLOR_VARIANTS[variant] || COLOR_VARIANTS.emerald;
  const isPositive = trend && !trend.startsWith("-");

  const Content = (
    <div className={`p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all group ${to || onClick ? "cursor-pointer hover:border-slate-300 dark:hover:border-slate-700" : ""}`}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {value}
          </h3>
        </div>

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color.bg} ${color.text} border ${color.border} group-hover:scale-105 transition-transform`}>
          <span className="material-symbols-outlined text-2xl">
            {icon}
          </span>
        </div>
      </div>

      {(trend !== null || subtext) && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
          {trend !== null ? (
            <div className="flex items-center gap-1.5">
              <span className={`inline-flex items-center text-[11px] font-extrabold px-1.5 py-0.5 rounded-md ${isPositive ? "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300" : "text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300"}`}>
                <span className="material-symbols-outlined text-[13px] mr-0.5">
                  {isPositive ? "trending_up" : "trending_down"}
                </span>
                {trend}
              </span>
              {trendText && (
                <span className="text-slate-400 dark:text-slate-500 font-medium text-[11px]">
                  {trendText}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400 dark:text-slate-500 text-[11px] font-medium">
              {subtext}
            </span>
          )}

          {to && (
            <span className="material-symbols-outlined text-slate-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all text-sm">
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
    return <div onClick={onClick}>{Content}</div>;
  }

  return Content;
};

export default KPICard;
