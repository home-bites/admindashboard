import React from "react";
import { Link } from "react-router-dom";

export const PageHeader = ({
  title,
  subtitle,
  breadcrumbs = [],
  actions = null,
  badge = null,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-[#E1E6E0]">
      <div>
        {/* Breadcrumbs */}
        {breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1.5 text-xs text-[#657067] mb-1.5 font-medium">
            <Link to="/dashboard" className="hover:text-[#245B43] transition-colors">
              Home
            </Link>
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                <span className="material-symbols-outlined text-[13px] text-[#929A93]">
                  chevron_right
                </span>
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-[#245B43] transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[#202820] font-semibold">
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Title & Badge */}
        <div className="flex items-center gap-3 flex-wrap">
          <h1
            className="text-2xl font-bold text-[#202820] tracking-tight"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {title}
          </h1>
          {badge}
        </div>

        {/* Subtitle */}
        {subtitle && (
          <p className="text-xs text-[#657067] mt-1 max-w-3xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {/* Action Controls */}
      {actions && (
        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
