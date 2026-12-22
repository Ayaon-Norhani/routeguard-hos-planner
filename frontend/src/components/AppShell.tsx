import type { ReactNode } from 'react';
import { Printer, Truck } from 'lucide-react';

interface Props<T extends string> {
  items: { id: T; label: string; icon: ReactNode; badge?: string }[];
  active: T;
  onChange: (id: T) => void;
  canExport: boolean;
  children: ReactNode;
}

export function AppShell<T extends string>({ items, active, onChange, canExport, children }: Props<T>) {
  return (
    <div className="min-h-screen text-slate-900 antialiased pb-20 md:pb-0 print:pb-0">
      <header className="no-print sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 font-display text-lg font-extrabold">
            <span className="rounded-xl bg-brand p-2 text-signal">
              <Truck className="h-5 w-5" />
            </span>
            RouteGuard
          </div>

          {/* backdrop-blur on the header traps fixed children, so the mobile bar is positioned from the header */}
          <nav aria-label="Main" className="whitespace-nowrap flex flex-1 cursor-pointer absolute inset-x-0 top-[calc(100dvh-4rem)] z-30 flex h-16 border-t border-slate-200 bg-white md:static md:h-auto md:gap-1 md:rounded-full md:border-0 md:bg-slate-100 md:p-1">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={active === item.id ? 'page' : undefined}
                className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 transition-colors aria-[current=page]:text-brand md:flex-row md:gap-2 md:rounded-full md:px-4 md:py-2 md:text-sm md:aria-[current=page]:bg-white md:aria-[current=page]:shadow-sm"
              >
                <span className="md:hidden lg:inline">{item.icon}</span>
                {item.label}
                {item.badge && <span className="hidden rounded-full bg-signal px-1.5 text-xs text-brand-dark lg:inline">{item.badge}</span>}
              </button>
            ))}
          </nav>

          {canExport ? (
            <button type="button" onClick={() => window.print()} className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold hover:border-brand hover:text-brand">
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
          ) : <span />}
        </div>
      </header>
      {children}
    </div>
  );
}