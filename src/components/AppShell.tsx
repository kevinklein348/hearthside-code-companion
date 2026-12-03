import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  BrainIcon,
  CpuIcon,
  FileTextIcon,
  GlobeIcon,
  HomeIcon,
  MenuIcon,
  MessageSquareIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { NodusLogo } from "@/components/NodusLogo";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  createNewThread,
  deleteThreadCascade,
  ensureInitialThread,
  getDb,
  notifyDataChanged,
  type ThreadRecord,
} from "@/lib/db";
import { useLanguage } from "@/lib/i18n";
import { fetchOllamaModels } from "@/lib/llm";
import {
  DEFAULT_SETTINGS,
  getActiveModelName,
  loadSettings,
  type AgentSettings,
} from "@/lib/settings";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [threads, setThreads] = useState<ThreadRecord[]>([]);
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);

  const navItems = [
    { to: "/" as const, label: t.nav.home, icon: HomeIcon },
    { to: "/memory" as const, label: t.nav.memory, icon: BrainIcon },
    { to: "/documents" as const, label: t.nav.documents, icon: FileTextIcon },
    { to: "/skills" as const, label: t.nav.skills, icon: CpuIcon },
    { to: "/settings" as const, label: t.nav.settings, icon: SettingsIcon },
    { to: "/setup" as const, label: t.nav.setup, icon: WrenchIcon },
  ];

  const refreshThreads = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const list = await getDb().threads.orderBy("updatedAt").reverse().toArray();
      setThreads(list);
    } catch {
      // ignore initial storage errors
    }
  }, []);

  const checkConnection = useCallback(async (current: AgentSettings) => {
    if (current.provider === "openai-compatible") {
      setOllamaOnline(Boolean(current.openaiApiKey.trim()));
      return;
    }
    try {
      await fetchOllamaModels(current.ollamaUrl, current.ollamaApiKey);
      setOllamaOnline(true);
    } catch {
      setOllamaOnline(false);
    }
  }, []);

  useEffect(() => {
    const initial = loadSettings();
    setSettings(initial);
    void refreshThreads();
    void checkConnection(initial);

    const onData = () => void refreshThreads();
    const onSettings = () => {
      const next = loadSettings();
      setSettings(next);
      void checkConnection(next);
    };

    window.addEventListener("nodus:data-changed", onData);
    window.addEventListener("nodus:settings-changed", onSettings);
    return () => {
      window.removeEventListener("nodus:data-changed", onData);
      window.removeEventListener("nodus:settings-changed", onSettings);
    };
  }, [refreshThreads, checkConnection]);

  const handleNewChat = async () => {
    const created = await createNewThread(t.nav.newChat);
    notifyDataChanged();
    setMobileOpen(false);
    await navigate({ to: "/chat/$threadId", params: { threadId: created.id } });
  };

  const handleDeleteThread = async (threadId: string) => {
    await deleteThreadCascade(threadId);
    notifyDataChanged();
    toast.success(t.nav.chatDeleted);
    if (location.pathname === `/chat/${threadId}`) {
      const next = await ensureInitialThread(t.nav.newChat);
      notifyDataChanged();
      await navigate({ to: "/chat/$threadId", params: { threadId: next.id } });
    }
  };

  const activeModel = getActiveModelName(settings);

  const languageToggle = (
    <div
      className="inline-flex items-center rounded-md border border-sidebar-border bg-background/60 p-0.5 text-[11px] font-mono"
      role="group"
      aria-label={t.nav.languageLabel}
    >
      <button
        type="button"
        onClick={() => setLanguage("de")}
        aria-pressed={language === "de"}
        className={cn(
          "rounded px-1.5 py-0.5 transition-colors cursor-pointer",
          language === "de"
            ? "bg-primary text-primary-foreground font-medium"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        DE
      </button>
      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={language === "en"}
        className={cn(
          "rounded px-1.5 py-0.5 transition-colors cursor-pointer",
          language === "en"
            ? "bg-primary text-primary-foreground font-medium"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        EN
      </button>
    </div>
  );

  const sidebarBody = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-3.5">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 focus-visible:outline-none"
        >
          <NodusLogo className="size-7" />
          <div className="leading-tight">
            <div className="font-semibold tracking-tight text-sm">Nodus</div>
            <div className="font-mono text-[11px] text-muted-foreground">{t.nav.subtitle}</div>
          </div>
        </Link>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={handleNewChat}
          title={t.nav.newChat}
          aria-label={t.nav.newChat}
        >
          <PlusIcon className="size-4" />
        </Button>
      </div>

      <div className="px-3 pt-3">
        <Button className="w-full justify-start gap-2" size="sm" onClick={handleNewChat}>
          <PlusIcon className="size-4" />
          {t.nav.newChat}
        </Button>
      </div>

      <div className="px-4 pt-4 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {t.nav.conversations}
      </div>

      <ScrollArea className="flex-1 px-2">
        <div className="space-y-0.5 pb-3">
          {threads.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">{t.nav.noChats}</p>
          ) : (
            threads.map((thread) => {
              const isActive = location.pathname === `/chat/${thread.id}`;
              return (
                <div
                  key={thread.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )}
                >
                  <Link
                    to="/chat/$threadId"
                    params={{ threadId: thread.id }}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-w-0 flex-1 items-center gap-2 truncate"
                  >
                    <MessageSquareIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{thread.title}</span>
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.nav.deleteChatLabel(thread.title)}
                    onClick={() => void handleDeleteThread(thread.id)}
                    className="size-6 shrink-0 opacity-60 hover:text-destructive hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <nav className="border-t border-sidebar-border p-2 space-y-0.5" aria-label={t.nav.areasLabel}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-primary font-medium"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center justify-between border-t border-sidebar-border px-3.5 py-2">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <GlobeIcon className="size-3.5" />
          <span>{language === "de" ? "Deutsch" : "English"}</span>
        </span>
        {languageToggle}
      </div>

      <Link
        to="/setup"
        onClick={() => setMobileOpen(false)}
        className="flex items-center justify-between gap-2 border-t border-sidebar-border px-3.5 py-2.5 text-xs hover:bg-sidebar-accent/50"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              ollamaOnline === true
                ? "bg-status-ok"
                : ollamaOnline === false
                  ? "bg-status-warn"
                  : "bg-muted-foreground",
            )}
          />
          <span className="truncate font-mono text-[11px] text-muted-foreground">
            {activeModel}
          </span>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {settings.provider === "ollama"
            ? ollamaOnline === true
              ? t.nav.statusLocal
              : t.nav.statusOffline
            : t.nav.statusApi}
        </span>
      </Link>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border md:block">
        {sidebarBody}
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{t.nav.navigationTitle}</SheetTitle>
          </SheetHeader>
          {sidebarBody}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 shrink-0 items-center justify-between border-b border-border px-3 md:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.nav.openMenu}
            onClick={() => setMobileOpen(true)}
          >
            <MenuIcon className="size-5" />
          </Button>
          <Link to="/" className="flex items-center gap-2">
            <NodusLogo className="size-6" />
            <span className="font-semibold text-sm tracking-tight">Nodus</span>
          </Link>
          <div className="flex items-center gap-1">
            {languageToggle}
            <Button variant="ghost" size="icon" aria-label={t.nav.newChat} onClick={handleNewChat}>
              <PlusIcon className="size-5" />
            </Button>
          </div>
        </header>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
