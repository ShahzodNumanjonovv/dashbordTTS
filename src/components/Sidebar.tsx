"use client";

import {
  LayoutDashboard,
  PhoneCall,
  Users,
  Megaphone,
  Bot,
  BarChart3,
  Settings,
  Fuel,
  X,
} from "lucide-react";

const NAV = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Calls", icon: PhoneCall },
  { label: "Contacts", icon: Users },
  { label: "Campaigns", icon: Megaphone },
  { label: "Assistants", icon: Bot },
  { label: "Analytics", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

export function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {/* Mobile backdrop */}
      <div
        aria-hidden={!open}
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-panel-2/95 px-4 py-5 backdrop-blur
          transition-transform duration-300 md:static md:z-auto md:translate-x-0 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="mb-7 flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent ring-1 ring-accent/30">
              <Fuel size={18} />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-text">CitiFuel</div>
              <div className="text-[11px] text-muted">AI Caller</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-panel hover:text-text md:hidden"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  item.active
                    ? "bg-accent/10 font-medium text-text ring-1 ring-accent/25"
                    : "text-muted hover:bg-panel hover:text-text"
                }`}
              >
                <Icon
                  size={18}
                  className={
                    item.active ? "text-accent" : "text-muted-2 group-hover:text-muted"
                  }
                />
                {item.label}
                {item.active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent shadow-glow" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 rounded-xl border border-border bg-panel/60 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-soft text-xs font-semibold text-black">
              OP
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-medium text-text">Operator</div>
              <div className="truncate text-[11px] text-muted">United Transport LLC</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
