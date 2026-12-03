import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  CloudIcon,
  DownloadIcon,
  LockIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  WrenchIcon,
} from "lucide-react";
import { useState } from "react";

import { NodusLogo } from "@/components/NodusLogo";
import { Button } from "@/components/ui/button";
import { ensureInitialThread, notifyDataChanged } from "@/lib/db";
import {
  DESKTOP_APP_DOWNLOAD_URL,
  DESKTOP_APP_FILE_NAME,
  SOURCE_ZIP_DOWNLOAD_URL,
  SOURCE_ZIP_FILE_NAME,
} from "@/lib/downloads";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nodus – 100 % anonymer, lokaler KI-Agent" },
      {
        name: "description",
        content:
          "Dein lokaler, anonymer KI-Agent ohne Cloud-Zwang. Lade Nodus direkt herunter und richte ihn in wenigen Minuten mit Ollama ein.",
      },
      { property: "og:title", content: "Nodus – 100 % anonymer, lokaler KI-Agent" },
      {
        property: "og:description",
        content:
          "Dein lokaler, anonymer KI-Agent ohne Cloud-Zwang. Lade Nodus direkt herunter und richte ihn in wenigen Minuten mit Ollama ein.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [openingChat, setOpeningChat] = useState(false);

  const handleOpenChat = async () => {
    setOpeningChat(true);
    try {
      const thread = await ensureInitialThread(t.nav.newChat);
      notifyDataChanged();
      await navigate({ to: "/chat/$threadId", params: { threadId: thread.id } });
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-10">
        <section className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-status-ok/35 bg-status-ok/10 px-3 py-1 font-mono text-xs text-status-ok">
            <ShieldCheckIcon className="size-3.5" />
            <span>{t.home.badge}</span>
          </div>

          <div className="flex items-start gap-4">
            <NodusLogo className="mt-1 hidden size-12 shrink-0 sm:block" />
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                {t.home.headline}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
                {t.home.introPrefix}
                <strong className="text-foreground">{t.home.introStrong}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg" className="gap-2">
              <a href={DESKTOP_APP_DOWNLOAD_URL} download={DESKTOP_APP_FILE_NAME}>
                <DownloadIcon className="size-4" />
                {t.home.desktopBtn}
              </a>
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="gap-2"
              disabled={openingChat}
              onClick={() => void handleOpenChat()}
            >
              <MessageSquareIcon className="size-4" />
              {openingChat ? t.home.openingChatBtn : t.home.openChatBtn}
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link to="/setup">
                <WrenchIcon className="size-4" />
                {t.home.setupBtn}
              </Link>
            </Button>
          </div>

          <div className="space-y-1 text-xs text-muted-foreground">
            <p>{t.home.desktopHint}</p>
            <p>
              {t.home.sourceZipPre}
              <a
                href={SOURCE_ZIP_DOWNLOAD_URL}
                download={SOURCE_ZIP_FILE_NAME}
                className="text-primary underline underline-offset-2"
              >
                {SOURCE_ZIP_FILE_NAME}
              </a>
              {t.home.sourceZipPost}
            </p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2" aria-label={t.home.privacyAriaLabel}>
          <div className="space-y-3 rounded-lg border border-status-ok/35 bg-card p-5">
            <div className="flex items-center gap-2 text-status-ok">
              <LockIcon className="size-4" />
              <h2 className="font-semibold text-base text-foreground">
                {t.home.localTitle}
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{t.home.localDesc}</p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {t.home.localBullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-primary">
              <CloudIcon className="size-4" />
              <h2 className="font-semibold text-base text-foreground">
                {t.home.cloudTitle}
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{t.home.cloudDesc}</p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {t.home.cloudBullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="space-y-4 border-t border-border pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                {t.home.stepsTitle}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t.home.stepsSubtitle}
              </p>
            </div>
            <Button asChild variant="ghost" size="sm" className="gap-1.5 text-primary">
              <Link to="/setup">
                {t.home.fullGuideBtn}
                <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">{t.home.step1Tag}</span>
              <h3 className="font-medium text-sm">{t.home.step1Title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t.home.step1DescPre}
                <code>nodus-lokal.zip</code>
                {t.home.step1DescPost}
              </p>
            </div>
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">{t.home.step2Tag}</span>
              <h3 className="font-medium text-sm">{t.home.step2Title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t.home.step2Desc1}
                <code>START_WINDOWS.bat</code>
                {t.home.step2Desc2}
                <code>START_MAC_LINUX.command</code>
                {t.home.step2Desc3}
                <code>http://localhost:8080</code>.
              </p>
            </div>
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">{t.home.step3Tag}</span>
              <h3 className="font-medium text-sm">{t.home.step3Title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t.home.step3Desc}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
