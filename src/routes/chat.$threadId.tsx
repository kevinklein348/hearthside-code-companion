import { createFileRoute } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export const Route = createFileRoute("/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "Chat – Nodus" },
      {
        name: "description",
        content:
          "Unterhaltung mit deinem lokalen KI-Agenten Nodus inklusive Werkzeugen und Code-Sandbox.",
      },
      { property: "og:title", content: "Chat – Nodus" },
      {
        property: "og:description",
        content:
          "Unterhaltung mit deinem lokalen KI-Agenten Nodus inklusive Werkzeugen und Code-Sandbox.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatRoutePage,
});

function ChatRoutePage() {
  const { threadId } = Route.useParams();
  return <ChatWorkspace key={threadId} threadId={threadId} />;
}
