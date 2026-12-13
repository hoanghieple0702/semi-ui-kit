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
  const active = mails.find((m) => m.id === detail.openId) ?? null;

  const close = () => {
    if (detail.openId) detail.close();
  };
  const archive = (mail: Mail) => {
    setMails((list) => list.filter((m) => m.id !== mail.id));
    close();
    // undo brings back this mail only, in its old place
    toast.undo("Đã lưu trữ thư", () => setMails((list) => MAILS.filter((m) => m.id === mail.id || list.some((x) => x.id === m.id))));
  };

  return (
    <Page fixed collapseHeader title="Hộp thư" actions={<RefreshButton onRefresh={() => new Promise<void>((done) => setTimeout(done, 600))} />}>
      {mails.length === 0 ? (
        <EmptyState variant="first-use" icon="inbox" title="Hộp thư trống" />
      ) : (
          <ListReaderLayout
            open={active !== null}
            openKey={active?.id}
            recordTitle={active?.subject}
            onClose={close}
            listLabel="Danh sách thư"
            readerLabel="Nội dung thư"
            // the marker sits inside: a wrapper around the layout would take `data-panels` out of the page body (16px sides)
            list={
              <Region n={3} inside className="flex shrink-0 flex-col divide-y divide-divider">
                <p className="py-2 pr-4 pl-10 text-chrome text-muted">{mails.length} thư</p>
                {mails.map((m) => (
              <Item
                key={m.id}
                title={m.subject}
                description={m.from}
                meta={m.time}
                selected={active?.id === m.id}
                onClick={() => detail.open(m.id)}
              />
                ))}
              </Region>
            }
            reader={
              active && (
                <>
                  <ReaderHeader
                    title={active.subject}
                    meta={`${active.from} · ${active.time}`}
                    action={{ label: "Trả lời", icon: "send", onClick: () => toast.info("Bản mẫu: chưa có khung trả lời") }}
                    moreActions={[
                      { label: "Đánh dấu chưa đọc", icon: "mail", onSelect: () => toast.info("Bản mẫu: thư mẫu không có trạng thái đã đọc") },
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
      )}
    </Page>
  );
}
