"use client";

import { Phone, Plug, CalendarCheck, Timer, Coins, type LucideIcon } from "lucide-react";
import type { StatsDTO } from "@/lib/types";
import { formatDuration } from "@/lib/format";

interface StatItem {
  key: string;
  label: string;
  value: string;
  icon: LucideIcon;
  tint: string;
}

export function StatsStrip({
  stats,
  loading,
}: {
  stats: StatsDTO | null;
  loading: boolean;
}) {
  const items: StatItem[] = [
    {
      key: "calls",
      label: "Calls today",
      value: stats ? String(stats.callsToday) : "—",
      icon: Phone,
      tint: "text-accent",
    },
    {
      key: "connect",
      label: "Connect rate",
      value: stats ? `${stats.connectRate}%` : "—",
      icon: Plug,
      tint: "text-info",
    },
    {
      key: "booked",
      label: "Meetings booked",
      value: stats ? String(stats.meetingsBooked) : "—",
      icon: CalendarCheck,
      tint: "text-success",
    },
    {
      key: "avg",
      label: "Avg duration",
      value: stats ? formatDuration(stats.avgDurationSec) : "—",
      icon: Timer,
      tint: "text-accent-soft",
    },
    {
      key: "credits",
      label: "Credits",
      value: stats ? `$${stats.credits.toFixed(2)}` : "—",
      icon: Coins,
      tint: "text-warning",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.key}
            className="panel relative overflow-hidden p-4"
          >
            <div className="absolute inset-x-0 top-0 h-px hairline" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted">
                {item.label}
              </span>
              <Icon size={15} className={item.tint} />
            </div>
            <div
              className={`mt-2 data text-2xl font-semibold text-text ${
                loading && !stats ? "animate-pulse text-muted-2" : ""
              }`}
            >
              {item.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
