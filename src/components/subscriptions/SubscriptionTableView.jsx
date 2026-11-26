import React from "react";
import {
  SLOT_BY_ID,
  STATUS_CONFIG,
} from "./subscriptionConstants";
import {
  inr,
  fmtDate,
  getPlanSnapshot,
  getSubscriptionSlots,
  calculateEntitlements,
  getCustomerType,
  getAttentionIndicators,
} from "./subscriptionHelpers";

export const SubscriptionTableView = ({
  subscriptions = [],
  customerById = {},
  checkedIds = new Set(),
  onToggleCheck,
  onToggleCheckAll,
  onOpenDetails,
  onOpenCalendar,
  onOpenEdit,
  onOpenSwitch,
  onOpenCancel,
  onOpenAudit,
  onTogglePause,
  isActingId = null,
}) => {
  const allChecked = subscriptions.length > 0 && subscriptions.every((s) => checkedIds.has(s.id));

  return (
    <div className="bg-white border border-[#E1E6E0] rounded-3xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E1E6E0] bg-[#FAF8F5] text-[10px] uppercase tracking-wider font-extrabold text-slate-400">
              <th className="pl-6 pr-2 py-3.5 w-10">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={onToggleCheckAll}
                  className="w-4 h-4 rounded accent-[#245B43] cursor-pointer"
                />
              </th>
              <th className="px-4 py-3.5">Subscriber Identity</th>
              <th className="px-4 py-3.5">Plan Terms (Snapshot)</th>
              <th className="px-4 py-3.5">Selected Meal Slots</th>
              <th className="px-4 py-3.5">Validity & Entitlements</th>
              <th className="px-4 py-3.5">Lifecycle Status</th>
              <th className="px-4 py-3.5">Financial Settlement</th>
              <th className="px-4 py-3.5">Attention Flags</th>
              <th className="pr-6 pl-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2EE] text-xs">
            {subscriptions.map((s) => {
              const cust = customerById[s.userId || s.customerId];
              const snapshot = getPlanSnapshot(s);
              const slots = getSubscriptionSlots(s);
              const entitlements = calculateEntitlements(s);
              const custType = getCustomerType(s, cust);
              const flags = getAttentionIndicators(s, [], cust);
              const isChecked = checkedIds.has(s.id);

              const statusKey = String(s.status || "pending").toLowerCase();
              const statusCfg = STATUS_CONFIG[statusKey] || STATUS_CONFIG.pending;
              const paidKey = String(s.paymentStatus || "").toLowerCase();
              const isPaid = ["paid", "verified", "success"].includes(paidKey);

              return (
                <tr
                  key={s.id}
                  className={`hover:bg-[#FAF8F5]/80 transition-colors ${
                    isChecked ? "bg-[#E8F3EE]/40" : ""
                  }`}
                >
                  <td className="pl-6 pr-2 py-4">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleCheck(s.id)}
                      className="w-4 h-4 rounded accent-[#245B43] cursor-pointer"
                    />
                  </td>

                  {/* Customer Identity */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#245B43] text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                        {(s._customerName || "C").charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                          <span>{s._customerName}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${custType.badge}`}>
                            {custType.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-1 mt-0.5">
                          <span className="material-symbols-outlined text-[13px] text-emerald-700">call</span>
                          <a href={`tel:${s._customerPhone}`} className="hover:underline">{s._customerPhone}</a>
                          <span className="text-slate-300">•</span>
                          <span className="font-mono text-slate-400">{s.customerId ? `cust_${s.customerId.slice(-5)}` : `sub_${s.id.slice(0, 6)}`}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Plan Terms (Snapshot) */}
                  <td className="px-4 py-4">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-800">{s._planTitle}</span>
                        <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200">
                          {snapshot.version || "v1.0"}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {s.durationDays || snapshot.durationDays || 7} Days • {s.availableDays || snapshot.availableDays || "Daily"}
                      </p>
                    </div>
                  </td>

                  {/* Meal Slots (All 15 combinations) */}
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-1">
                      {slots.map((slotId) => {
                        const info = SLOT_BY_ID[slotId];
                        return (
                          <span
                            key={slotId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F3EE] text-[#1E4D38] border border-[#A8D5BA] text-[10px] font-bold"
                          >
                            <span>{info?.foodIcon || "🍲"}</span>
                            <span>{info?.label || slotId}</span>
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  {/* Validity & Entitlements */}
                  <td className="px-4 py-4">
                    <div className="space-y-1">
                      <div className="text-slate-700 font-semibold text-[11px]">
                        {fmtDate(s.startDate)} → {fmtDate(s.endDate)}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 font-medium">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                          <div
                            style={{ width: `${entitlements.completionPct}%` }}
                            className="bg-[#245B43] h-full"
                          />
                        </div>
                        <span>{entitlements.delivered}/{entitlements.totalPurchased} meals</span>
                      </div>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusCfg.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                      {statusCfg.label}
                    </span>
                  </td>

                  {/* Financial Settlement */}
                  <td className="px-4 py-4">
                    <div>
                      <span className="font-black text-slate-900 block tabular-nums text-xs">
                        {inr(s._planPrice)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[9px] font-bold border mt-0.5 ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {isPaid ? "Paid" : "Pending"}
                      </span>
                    </div>
                  </td>

                  {/* Attention Flags */}
                  <td className="px-4 py-4">
                    {flags.length > 0 ? (
                      <div className="flex flex-col gap-1 max-w-[150px]">
                        {flags.slice(0, 2).map((flag, idx) => (
                          <span
                            key={idx}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold truncate ${
                              flag.urgent ? "bg-rose-50 text-rose-800 border border-rose-200" : "bg-amber-50 text-amber-800 border border-amber-200"
                            }`}
                          >
                            {flag.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-medium">—</span>
                    )}
                  </td>

                  {/* Contextual Actions */}
                  <td className="pr-6 pl-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onOpenDetails(s)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white text-[11px] font-bold transition shadow-2xs"
                        title="View Full Drawer Details"
                      >
                        Details
                      </button>

                      <button
                        onClick={() => onOpenCalendar(s)}
                        className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                        title="View Calendar"
                      >
                        <span className="material-symbols-outlined text-[16px]">calendar_month</span>
                      </button>

                      <button
                        onClick={() => onOpenAudit(s)}
                        className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                        title="View Audit Logs"
                      >
                        <span className="material-symbols-outlined text-[16px]">history</span>
                      </button>

                      <button
                        onClick={() => onOpenEdit(s)}
                        className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                        title="Edit Subscription"
                      >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                      </button>

                      {["active", "paused"].includes(statusKey) && (
                        <button
                          onClick={() => onOpenSwitch(s)}
                          className="p-1.5 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition"
                          title="Switch Plan"
                        >
                          <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                        </button>
                      )}

                      {["active", "paused", "pending"].includes(statusKey) && (
                        <button
                          onClick={() => onOpenCancel(s)}
                          className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
                          title="Cancel & Refund"
                        >
                          <span className="material-symbols-outlined text-[16px]">cancel</span>
                        </button>
                      )}

                      {statusKey === "active" && (
                        <button
                          disabled={isActingId === s.id}
                          onClick={() => onTogglePause(s, "Paused")}
                          className="px-2 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] transition disabled:opacity-50"
                        >
                          Pause
                        </button>
                      )}

                      {statusKey === "paused" && (
                        <button
                          disabled={isActingId === s.id}
                          onClick={() => onTogglePause(s, "Active")}
                          className="px-2 py-1 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white font-bold text-[10px] transition disabled:opacity-50"
                        >
                          Resume
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SubscriptionTableView;
