"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionConfirmation, AIChat, AssistantMessage, ChatSuggestion, Item, ItemGroup, Page, ToolCall, type ChatItem } from "@semi/ui";
import { useShowcase } from "../context";
import { money } from "../data";
import { Region } from "../Region";

type Answer = "pending" | "approved" | "rejected";

export default function ShowcaseAssistant() {
  const router = useRouter();
  const { orders } = useShowcase();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState("");
  const [answer, setAnswer] = useState<Answer>("pending");

  const send = (text: string) =>
    setMessages((ms) => [...ms, { id: ms.length + 1, role: "user", content: text }, { id: ms.length + 2, role: "assistant", content: "Có 3 đơn của Tiệm Lá Xanh đang chờ. Tôi soạn sẵn tin báo lịch giao, chờ bạn duyệt." }]);
  const reset = () => {
    setMessages([]);
    setAnswer("pending");
  };

  return (
    <Page fixed title="Trợ lý">
      {/* a workspace: the assistant docks beside the work (placement="workspace", the whole screen on phones) */}
      <Region n={3} className="relative min-h-0 flex-1">
        <div className="max-w-sm">
          <ItemGroup label="Đơn đang chờ" showLabel>
            {orders
              .filter((o) => o.status === "pending")
              .slice(0, 5)
              .map((o) => (
                <Item key={o.id} title={o.id} description={o.customer} meta={money(o.total)} href={`/demo/showcase/orders/?open=${o.id}`} />
              ))}
          </ItemGroup>
        </div>
        <AIChat
        title="Trợ lý kho"
        placement="workspace"
        widthKey={null}
        messages={messages}
        busy={false}
        value={draft}
        onValueChange={setDraft}
        onSend={send}
        onStop={() => undefined}
        onRetry={() => undefined}
        onClose={() => router.push("/demo/showcase/")}
        onNewChat={messages.length ? reset : undefined}
        empty={<ChatSuggestion onClick={() => send("Báo lịch giao cho Tiệm Lá Xanh")}>Báo lịch giao cho Tiệm Lá Xanh</ChatSuggestion>}
        renderAnswer={(m) => (
          <AssistantMessage>
            <div className="flex flex-col gap-stack">
              <ToolCall name="search_orders" title="Tìm đơn đang chờ" icon="search" status="done" output="3 đơn" />
              <p className="text-ui text-body">{m.content}</p>
              <Region n={4}>
                <ActionConfirmation
                  title="Gửi tin cho Tiệm Lá Xanh?"
                  icon="send"
                  approveLabel="Gửi tin"
                  state={answer}
                  onApprove={() => setAnswer("approved")}
                  onReject={() => setAnswer("rejected")}
                >
                  “3 đơn của bạn sẽ được giao sáng thứ Ba.”
                </ActionConfirmation>
              </Region>
            </div>
          </AssistantMessage>
        )}
      />
      </Region>
    </Page>
  );
}
