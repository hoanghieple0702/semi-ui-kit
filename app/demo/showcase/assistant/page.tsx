"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionConfirmation, AIChat, AssistantMessage, ChatSuggestion, ToolCall, type ChatItem } from "@semi/ui";
import { Region } from "../Region";

type Answer = "pending" | "approved" | "rejected";

export default function ShowcaseAssistant() {
  const router = useRouter();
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
    <Region n={3} className="h-[70dvh]">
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
  );
}
