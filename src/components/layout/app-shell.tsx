"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  FileDown,
  HardDrive,
  History,
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useStore } from "@/components/shared/store-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard/", match: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calculator/", match: "/calculator", label: "Calculator", icon: Calculator },
  { href: "/subjects/", match: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/performance/", match: "/performance", label: "Performance", icon: BarChart3 },
  { href: "/history/", match: "/history", label: "History", icon: History },
  { href: "/reports/", match: "/reports", label: "Reports", icon: FileDown },
  { href: "/profile/", match: "/profile", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const {
    data,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    storageError,
  } = useStore();

  const isActive = (match: string) =>
    pathname === match || pathname === `${match}/` || pathname.startsWith(`${match}/`);

  const navList = (onNavigate?: () => void) => (
    <nav aria-label="Main navigation" className="space-y-1">
      {NAV_ITEMS.map(({ href, match, label, icon: Icon }) => {
        const active = isActive(match);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-150",
              active
                ? "bg-primary-tint text-primary shadow-xs before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-full before:bg-accent"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-52 xl:w-60 lg:shrink-0 lg:flex-col border-r border-border bg-surface">
        <div className="flex h-16 items-center px-5 border-b border-border">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-3">{navList()}</div>

        <div className="border-t border-border p-4 space-y-2">
          <div className="flex items-start gap-2 rounded-lg bg-surface-muted/70 p-2.5 text-xs text-ink-muted">
            <HardDrive className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p className="leading-snug">
              Saved in this browser only. Not synced across devices.
            </p>
          </div>
          <Link
            href="/profile/"
            className="block truncate px-1 text-xs font-medium text-ink-muted hover:text-ink"
          >
            {data.settings.studentName}
          </Link>
        </div>
      </aside>

      {/* Mobile navigation drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-ink/40"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl">
            <div className="flex h-16 items-center justify-between px-4 border-b border-border">
              <Link href="/" onClick={() => setDrawerOpen(false)}>
                <BrandLogo />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {navList(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-border p-4 text-xs text-ink-muted">
              Saved in this browser only. Not synced across devices.
            </div>
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-1.5 sm:gap-3 border-b border-border bg-surface/95 px-2.5 sm:px-4 backdrop-blur-xs lg:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link href="/" className="shrink-0 lg:hidden">
              <BrandLogo compact />
            </Link>
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-muted/60 px-2.5 py-1 text-xs text-ink-muted">
              <HardDrive className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Local browser storage · Not synced
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 relative">
            <ThemeToggle />

            {/* In-app notifications bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Notifications${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} unread)` : ""}`}
                aria-expanded={notifOpen}
                className="relative inline-flex min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white dark:text-canvas tabular-nums">
                    {unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div
                    role="region"
                    aria-label="Notifications"
                    className="absolute right-0 top-12 z-40 w-80 max-w-[90vw] rounded-xl border border-border bg-surface shadow-lg"
                  >
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                      <p className="text-sm font-semibold text-ink">Notifications</p>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-medium text-primary hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-border">
                      {data.notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-ink-muted">
                          No notifications yet. You’ll see updates when a subject changes status
                          or completes its final score.
                        </p>
                      ) : (
                        data.notifications.slice(0, 15).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={cn(
                              "w-full px-4 py-3 text-left transition-colors hover:bg-surface-muted/60 cursor-pointer",
                              n.readAt === null && "bg-primary-tint/35",
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-ink">{n.title}</p>
                              {n.readAt === null && (
                                <span
                                  className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary"
                                  aria-label="Unread"
                                />
                              )}
                            </div>
                            <p className="mt-1 text-xs text-ink-muted">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {storageError && (
          <div
            role="alert"
            className="border-b border-warning/40 bg-warning-tint px-4 py-2 text-xs text-warning lg:px-8"
          >
            {storageError}
          </div>
        )}

        <main
          id="main-content"
          className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-3 py-5 sm:px-5 sm:py-6 lg:px-6 xl:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
