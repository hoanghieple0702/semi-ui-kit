"use client";

import { useState } from "react";
import { Button, confirmDialog, CustomSelect, DatePicker, Field, FormActions, FormErrorSummary, Input, Modal, NumberInput, Textarea, toast, useFormValidation } from "@semi/ui";
import { CUSTOMERS, type Order } from "./data";

const EMPTY = { customer: "", phone: "", date: "", items: "", note: "" };

/** The create-order form (§9b): errors under the fields, asks before throwing typed work away, Huỷ then the main button. */
export function CreateOrder({ open, onClose, onCreate, nextId }: { open: boolean; onClose: () => void; onCreate: (order: Order) => void; nextId: string }) {
  const [values, setValues] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (value: string) => setValues((v) => ({ ...v, [key]: value }));
  const form = useFormValidation(values, {
    customer: (v) => (v ? undefined : "Chọn khách hàng."),
    phone: (v) => (v && !/^0\d{9}$/.test(v.replace(/\s/g, "")) ? "Số điện thoại bắt đầu bằng 0, đủ 10 số." : undefined),
    items: (v) => (Number(v) >= 1 ? undefined : "Nhập số lượng từ 1."),
  });
  const reset = () => {
    setValues(EMPTY);
    form.reset();
    onClose();
  };
  const close = async () => {
    const dirty = Object.values(values).some(Boolean);
    if (dirty && !(await confirmDialog({ title: "Bỏ đơn đang nhập?", message: "Những gì đã nhập sẽ mất.", confirmLabel: "Bỏ đơn" }))) return;
    reset();
  };
  const save = () => {
    if (!form.validate()) return;
    const items = Number(values.items);
    onCreate({ id: nextId, customer: values.customer, phone: values.phone, status: "pending", channel: "phone", total: items * 185_000, date: "2026-12-13", delivery: values.date || undefined, note: values.note.trim() || undefined, items });
    toast.success(`Đã tạo đơn ${nextId}`);
    reset();
  };

  return (
    <Modal open={open} onClose={() => void close()} title="Tạo đơn" closeOnBackdrop={false} footer={<FormActions placement="modal" create onCancel={() => void close()} onSubmit={save} />}>
      <form
        noValidate
        className="flex flex-col gap-stack"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Khách hàng" required error={form.errors.customer}>
          <CustomSelect variant="field" value={values.customer} onChange={set("customer")} placeholder="Chọn khách hàng" options={CUSTOMERS.map((c) => ({ value: c, label: c }))} />
        </Field>
        <div className="grid gap-stack sm:grid-cols-2">
          <Field label="Số lượng" required error={form.errors.items}>
            <NumberInput integer unit="kiện" value={values.items} onChange={(e) => set("items")(e.target.value)} onBlur={form.blur("items")} />
          </Field>
          <Field label="Ngày giao">
            <DatePicker value={values.date} onChange={set("date")} />
          </Field>
        </div>
        <Field label="Số điện thoại" kind="tel" hint="Không bắt buộc." error={form.errors.phone}>
          <Input value={values.phone} onChange={(e) => set("phone")(e.target.value)} onBlur={form.blur("phone")} />
        </Field>
        <Field label="Ghi chú">
          <Textarea value={values.note} onChange={(e) => set("note")(e.target.value)} rows={3} />
        </Field>
        <FormErrorSummary errors={form.errors} />
        {/* the buttons sit in the Modal footer, outside the form: Enter in a field needs a submit button inside */}
        <Button type="submit" className="hidden">
          Tạo
        </Button>
      </form>
    </Modal>
  );
}
