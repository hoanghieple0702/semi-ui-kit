"use client";

import React, { useEffect, useMemo, useState } from "react";
import data from "../../logos/logos.json";
import { Logo, type LogoKind, type LogoName } from "../../src/logos";
import { PageTitle } from "../../src/PageTitle";
import { SearchPill, StickyContextBar } from "../../src/SearchPill";
import { SegmentedControl } from "../../src/SegmentedControl";
import { Card } from "../../src/Card";
import { Button } from "../../src/Button";
import { Alert, EmptyState } from "../../src/Feedback";
import { toast } from "../../src/Toast";

type Entry = { id: string; kind: string; name: string; aliases?: string[]; category?: string };
const ALL = data as Entry[];
const KIND_LABEL: Record<LogoKind | "all", string> = { all: "Tất cả", bank: "Ngân hàng", brand: "Thương hiệu", tech: "Công nghệ" };
const STEP = 96;

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const SEARCH = ALL.map((l) => ({ ...l, text: fold([l.id, l.name, ...(l.aliases ?? []), l.category ?? ""].join(" ")) }));

export default function LogosPage() {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<LogoKind | "all">("all");
  const [shown, setShown] = useState(STEP);

  const found = useMemo(() => {
    const q = fold(search.trim());
    return SEARCH.filter((l) => (kind === "all" || l.kind === kind) && (!q || l.text.includes(q)));
  }, [search, kind]);
  useEffect(() => setShown(STEP), [search, kind]);

  const copy = (id: string) => {
    navigator.clipboard.writeText(`<Logo name="${id}" />`).then(
      () => toast.success(`Đã copy <Logo name="${id}" />. Chép file vào app: npx semi logos add ${id}`),
      () => toast.error(`Không copy được. Đoạn mã: <Logo name="${id}" />`),
    );
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageTitle title="Logos" />
        <p className="text-ui text-muted max-w-3xl">
          <strong className="text-body font-medium">{ALL.length} logo</strong> ngân hàng, thương hiệu và công nghệ. Bấm một logo để copy{" "}
          <code className="text-body">&lt;Logo name=&quot;…&quot; /&gt;</code> từ <code className="text-body">@semi/ui/logos</code>, rồi chạy{" "}
          <code className="text-body">npx semi logos add &lt;id&gt;</code> trong app.
        </p>
        <Alert tone="info" title="Logo thuộc chủ sở hữu">
          Chỉ dùng để nhận diện đúng ngân hàng, cửa hàng hay sản phẩm. Không đổi màu, không ngụ ý hợp tác. Semi không liên kết với chủ sở hữu nào; muốn gỡ
          logo, mở issue trên GitHub.
        </Alert>
      </div>

      <StickyContextBar label="Tìm và lọc logo">
        <SearchPill value={search} onChange={setSearch} label="Tìm logo" placeholder="Tên, id hoặc dòng sao kê" focusKey="/" debounce={0} />
        <SegmentedControl<LogoKind | "all">
          label="Loại logo"
          value={kind}
          onChange={(v) => setKind(v)}
          options={(Object.keys(KIND_LABEL) as (LogoKind | "all")[]).map((k) => ({ key: k, label: KIND_LABEL[k] }))}
        />
      </StickyContextBar>

      <p className="text-chrome text-muted tabular-nums" role="status">
        {Math.min(shown, found.length)} / {found.length} logo
      </p>

      {found.length === 0 ? (
        <EmptyState icon="search" title={`Không có logo nào khớp “${search}”`} description="Thử tên ngắn hơn, ví dụ “vietcombank”, “momo” hay “react”." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2.5">
          {found.slice(0, shown).map((l) => (
            <Card key={l.id} onClick={() => copy(l.id)} title={`Copy <Logo name="${l.id}" />`} className="flex flex-col items-center justify-center gap-2 text-center">
              <Logo name={l.id as LogoName} size="lg" />
              <span className="w-full">
                <span className="text-ui font-medium text-strong block truncate">{l.name}</span>
                <span className="text-chrome text-muted block truncate">{l.id}</span>
              </span>
            </Card>
          ))}
        </div>
      )}

      {shown < found.length && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => setShown((n) => n + STEP)}>
            Xem thêm
          </Button>
        </div>
      )}
    </div>
  );
}
