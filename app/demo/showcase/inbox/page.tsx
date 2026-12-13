"use client";

import { useState } from "react";
import { EmptyState, Item, ListReaderLayout, Page, ReaderHeader, RefreshButton, toast, useDetailParam } from "@semi/ui";
import { CUSTOMERS } from "../data";
import { Region } from "../Region";

type Mail = { id: string; subject: string; from: string; time: string; paragraphs: string[] };

const SUBJECTS = [
  "Đổi lịch giao đơn KM-2080 sang sáng thứ Ba",
  "Xin báo giá thùng giấy cỡ vừa cho quý sau, kèm điều kiện giao nhiều đợt và đổi trả khi hàng bị ẩm",
  "Đã nhận đủ hàng",
  "Hỏi tồn kho băng keo trong",
];
const MAILS: Mail[] = Array.from({ length: 18 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject: SUBJECTS[i % SUBJECTS.length],
  from: CUSTOMERS[i % CUSTOMERS.length],
  time: `${8 + (i % 10)}:${String((i * 13) % 60).padStart(2, "0")}`,
  paragraphs: Array.from(
    { length: 12 },
    (_, p) => `${p + 1}. Kho vui lòng kiểm tra lại số lượng và xác nhận lịch giao trước 15:00 để chúng tôi sắp người nhận hàng.`,
  ),
}));

export default function ShowcaseInbox() {
  const detail = useDetailParam();
  const [mails, setMails] = useState(MAILS);
  const [fallbackId, setFallbackId] = useState<string | null>(MAILS[0].id);
  const openId = detail.openId ?? fallbackId;
  const active = mails.find((m) => m.id === openId) ?? null;

  const close = () => {
    setFallbackId(null);
    if (detail.openId) detail.close();
  };
  const archive = (mail: Mail) => {
    const before = mails;
    setMails(mails.filter((m) => m.id !== mail.id));
    close();
    toast.undo("Đã lưu trữ thư", () => setMails(before));
  };

  return (
    <Page fixed collapseHeader title="Hộp thư" actions={<RefreshButton onRefresh={() => new Promise<void>((done) => setTimeout(done, 600))} />}>
      {mails.length === 0 ? (
        <EmptyState variant="first-use" icon="inbox" title="Hộp thư trống" />
      ) : (
        <Region n={3} className="flex min-h-0 flex-1 flex-col">
          <ListReaderLayout
            open={active !== null}
            openKey={active?.id}
            recordTitle={active?.subject}
            onClose={close}
            listLabel="Danh sách thư"
            readerLabel="Nội dung thư"
            list={mails.map((m) => (
              <Item
                key={m.id}
                title={m.subject}
                description={m.from}
                meta={m.time}
                selected={active?.id === m.id}
                onClick={() => {
                  setFallbackId(m.id);
                  detail.open(m.id);
                }}
              />
            ))}
            reader={
              active && (
                <>
                  <ReaderHeader
                    title={active.subject}
                    meta={`${active.from} · ${active.time}`}
                    action={{ label: "Trả lời", icon: "send", onClick: () => toast.success("Đã mở khung trả lời") }}
                    moreActions={[
                      { label: "Đánh dấu chưa đọc", icon: "mail", onSelect: () => toast.info("Đã đánh dấu chưa đọc") },
                      { label: "Lưu trữ", icon: "folder", onSelect: () => archive(active) },
                    ]}
                  />
                  <div className="flex max-w-2xl flex-col gap-stack p-card">
                    {active.paragraphs.map((p) => (
                      <p key={p} className="text-ui text-body">
                        {p}
                      </p>
                    ))}
                  </div>
                </>
              )
            }
          />
        </Region>
      )}
    </Page>
  );
}
