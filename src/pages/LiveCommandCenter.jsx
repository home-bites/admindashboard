import React, { useState, useEffect } from "react";
import * as repos from "../repositories";
import { useUiStore } from "../store/uiStore";
import { isActiveOrder, ACTIVE_ORDER_WINDOW } from "../lib/orderStages";

export function minsAgo(iso) {
  if (!iso) return "just now";
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "just now";
  const mins = Math.floor((Date.now() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

const LiveCommandCenter = () => {
  const { addToast } = useUiStore();
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRider, setSelectedRider] = useState(null);

  const [ordersError, setOrdersError] = useState(null);
  const [windowSaturated, setWindowSaturated] = useState(false);

  useEffect(() => {
    const unsubOrders = repos.orderRepository.listenRecent(
      { limitTo: ACTIVE_ORDER_WINDOW },
      (items, meta) => {
        setOrders((items || []).filter(isActiveOrder));
        setWindowSaturated(
          Boolean(meta?.saturated) &&
            (items || []).filter(isActiveOrder).length > ACTIVE_ORDER_WINDOW * 0.8
        );
        setOrdersError(null);
      },
      (err) => setOrdersError(err.message || "Live order feed stopped.")
    );

    const unsubRiders = repos.deliveryPartnerRepository.subscribeToAll(
      (items) => {
        const list = items || [];
        setRiders(list);
        setLoading(false);
        if (!selectedRider && list.length > 0) {
          setSelectedRider(list[0]);
        }
      },
      () => setLoading(false)
    );

    return () => {
      if (typeof unsubOrders === "function") unsubOrders();
      if (typeof unsubRiders === "function") unsubRiders();
    };
  }, []);

  const onlineRiders = riders.filter((r) => r.isOnline);
  const lowBatteryRiders = riders.filter(
    (r) => typeof r.batteryLevel === "number" && r.batteryLevel <= 15
  );

  return (
    <div className="space-y-6 antialiased">
      {/* ── Feed Warnings ── */}
      {ordersError && (
        <div className="flex items-start gap-3 rounded-xl border border-[#C62828]/25 bg-[#FFEBEE] px-4 py-3">
          <span className="material-symbols-outlined text-[20px] text-[#C62828]">error</span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#C62828]">Live order stream paused</p>
            <p className="mt-0.5 text-[11px] text-[#657067]">
              {ordersError} Refresh to re-establish live telemetric feed.
            </p>
          </div>
        </div>
      )}

      {windowSaturated && (
        <div className="flex items-start gap-3 rounded-xl border border-[#B45309]/25 bg-[#FEF3C7] px-4 py-3">
          <span className="material-symbols-outlined text-[20px] text-[#B45309]">warning</span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#B45309]">Radar Capacity Alert</p>
            <p className="mt-0.5 text-[11px] text-[#657067]">
              High order velocity: over {ACTIVE_ORDER_WINDOW * 0.8} active in-flight orders. Review dispatch board.
            </p>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E1E6E0]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#245B43] animate-pulse" />
            <h1
              className="text-2xl font-bold tracking-tight text-[#202820]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Live Command Center
            </h1>
          </div>
          <p className="text-xs text-[#657067] mt-1">
            Real-time fleet telemetry, delivery dispatch tracking, and live order pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 bg-[#EAF3EC] border border-[#245B43]/20 rounded-lg text-[#245B43] font-bold text-xs flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#245B43]" />
            {orders.length} In-Flight Orders
          </div>
          <div className="px-3 py-1.5 bg-[#E3F2FD] border border-[#1565C0]/20 rounded-lg text-[#1565C0] font-bold text-xs flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#1565C0]" />
            {onlineRiders.length} Riders Active
          </div>
          {lowBatteryRiders.length > 0 && (
            <div className="px-3 py-1.5 bg-[#FFEBEE] border border-[#C62828]/20 rounded-lg text-[#C62828] font-bold text-xs flex items-center gap-1.5 shadow-2xs">
              <span className="material-symbols-outlined text-[15px]">battery_alert</span>
              {lowBatteryRiders.length} Low Battery
            </div>
          )}
        </div>
      </div>

      {/* ── Spatial Radar Visualizer & Fleet Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Spatial Radar Visualizer (Signature Light Edition) */}
        <div className="lg:col-span-8 bg-[#FAF8F5] rounded-2xl border border-[#E1E6E0] p-6 relative overflow-hidden flex flex-col justify-between min-h-[460px] shadow-subtle">
          {/* Top HUD */}
          <div className="flex items-center justify-between z-10 border-b border-[#E1E6E0] pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#245B43] animate-ping" />
              <span className="text-xs font-mono font-bold text-[#202820] uppercase tracking-wider">
                Metropolitan Service Zone Grid
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#245B43] bg-[#EAF3EC] px-2.5 py-1 rounded-md border border-[#245B43]/20 font-bold">
              GPS STREAM: LIVE SYNC
            </span>
          </div>

          {/* Concentric Radar Graphic Simulation (Light Styling) */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
            <div className="w-[500px] h-[500px] border border-[#245B43]/30 rounded-full" />
            <div className="w-[360px] h-[360px] border border-[#245B43]/40 rounded-full" />
            <div className="w-[220px] h-[220px] border border-[#245B43]/50 rounded-full animate-pulse" />
            <div className="w-[90px] h-[90px] border border-[#245B43]/70 rounded-full" />
            <div className="absolute w-[500px] h-0.5 bg-[#245B43]/20" />
            <div className="absolute h-[500px] w-0.5 bg-[#245B43]/20" />
          </div>

          {/* Rider Cards Grid */}
          <div className="z-10 my-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {riders.slice(0, 9).map((rider, idx) => {
                const isSelected = selectedRider?.id === rider.id;
                const isLowBat = typeof rider.batteryLevel === "number" && rider.batteryLevel <= 15;

                return (
                  <div
                    key={rider.id || idx}
                    onClick={() => setSelectedRider(rider)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? "bg-[#EAF3EC] border-[#245B43] text-[#245B43] shadow-xs ring-1 ring-[#245B43]/40"
                        : "bg-white border-[#E1E6E0] text-[#202820] hover:border-[#CDD4CB] hover:bg-[#F7F8F6]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${rider.isOnline ? "bg-[#2E7D32]" : "bg-[#929A93]"}`} />
                        <span className="text-xs font-bold truncate">{rider.name || `Partner #${idx + 1}`}</span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-[#245B43] shrink-0">
                        {rider.currentSpeed ? `${rider.currentSpeed} km/h` : "Stationary"}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono pt-1.5 border-t border-[#E1E6E0]">
                      <span className="text-[#657067]">
                        {rider.lastActiveAt ? minsAgo(rider.lastActiveAt) : "Online"}
                      </span>
                      {typeof rider.batteryLevel === "number" ? (
                        <span className={isLowBat ? "text-[#C62828] font-bold" : "text-[#657067]"}>
                          {isLowBat ? "⚠ " : ""}{rider.batteryLevel}%
                        </span>
                      ) : (
                        <span className="text-[#929A93]">Bat —</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom HUD */}
          <div className="z-10 flex flex-wrap items-center justify-between text-[11px] text-[#657067] pt-3 border-t border-[#E1E6E0] font-mono">
            <span>Select any delivery partner to inspect telemetry and dispatch history</span>
            <span className="text-[#245B43] font-bold">100% SATELLITE LOCK</span>
          </div>
        </div>

        {/* Selected Rider Inspector & Live Queue */}
        <div className="lg:col-span-4 space-y-6">
          {/* Rider Details Inspector */}
          {selectedRider ? (
            <div className="bg-white border border-[#E1E6E0] rounded-2xl p-5 shadow-subtle space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E1E6E0]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF3EC] text-[#245B43] flex items-center justify-center font-bold text-sm border border-[#245B43]/20">
                    {(selectedRider.name || "R").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#202820]">
                      {selectedRider.name || "Delivery Partner"}
                    </h3>
                    <p className="text-[11px] text-[#657067] font-mono">
                      {selectedRider.phone || "No phone registered"}
                    </p>
                  </div>
                </div>

                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedRider.isOnline ? "bg-[#E8F5E9] text-[#2E7D32] border border-[#2E7D32]/20" : "bg-[#F1F3F0] text-[#657067]"
                }`}>
                  {selectedRider.isOnline ? "Online" : "Offline"}
                </span>
              </div>

              {/* Telemetry Strip */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0]">
                  <span className="text-[10px] font-bold uppercase text-[#929A93]">Battery</span>
                  <p className="text-base font-bold text-[#202820] mt-0.5 tabular-nums">
                    {selectedRider.batteryLevel !== undefined ? `${selectedRider.batteryLevel}%` : "—"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0]">
                  <span className="text-[10px] font-bold uppercase text-[#929A93]">Last Ping</span>
                  <p className="text-base font-bold text-[#202820] mt-0.5">
                    {selectedRider.lastActiveAt ? minsAgo(selectedRider.lastActiveAt) : "Active"}
                  </p>
                </div>
              </div>

              {/* Direct Communication Actions */}
              {selectedRider.phone && (
                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={`tel:${selectedRider.phone}`}
                    className="flex-1 py-2 rounded-lg bg-[#F1F3F0] hover:bg-[#E8ECE6] text-[#202820] text-xs font-semibold text-center flex items-center justify-center gap-1.5 transition-colors border border-[#E1E6E0]"
                  >
                    <span className="material-symbols-outlined text-[15px] text-[#245B43]">call</span>
                    Call Rider
                  </a>
                  <a
                    href={`https://wa.me/${selectedRider.phone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2 rounded-lg bg-[#EAF3EC] hover:bg-[#EAF3EC]/80 border border-[#245B43]/20 text-[#245B43] text-xs font-semibold text-center flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px] text-[#245B43]">chat</span>
                    WhatsApp
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E1E6E0] rounded-2xl p-6 text-center text-[#929A93] text-xs">
              Select a partner on the grid to inspect details.
            </div>
          )}

          {/* In-Flight Orders Queue */}
          <div className="bg-white border border-[#E1E6E0] rounded-2xl p-5 shadow-subtle space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E1E6E0]">
              <h3 className="text-xs font-bold text-[#202820] uppercase tracking-wider">
                In-Flight Orders ({orders.length})
              </h3>
              <span className="text-[10px] font-bold text-[#245B43] bg-[#EAF3EC] px-2 py-0.5 rounded border border-[#245B43]/20">
                Live Dispatch
              </span>
            </div>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {orders.length === 0 ? (
                <div className="py-8 text-center text-[#929A93] text-xs italic">
                  No active orders in flight right now.
                </div>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E1E6E0] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#245B43]">#{o.id}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EAF3EC] text-[#245B43]">
                        {o.status || "Preparing"}
                      </span>
                    </div>
                    <p className="font-semibold text-[#202820] truncate">
                      {o.customerName || "Customer"}
                    </p>
                    <div className="text-[10px] text-[#657067] flex items-center justify-between pt-1">
                      <span>{(o.items || []).length} items</span>
                      <span className="font-bold text-[#202820] tabular-nums">
                        ₹{Number(o.total || o.totalAmount || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveCommandCenter;
