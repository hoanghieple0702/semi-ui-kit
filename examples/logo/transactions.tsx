import { Avatar } from "@semi/ui";
import { Logo, isLogoName } from "@semi/ui/logos";

const ROWS = [
  { code: "circle-k", name: "Circle K", amount: "45.000 ₫" },
  { code: "gs25", name: "GS25", amount: "32.000 ₫" },
  { code: "local-shop", name: "Tạp hoá Cô Ba", amount: "18.000 ₫" },
];

export default function LogoTransactions() {
  return (
    <ul className="w-full max-w-sm divide-y divide-divider">
      {ROWS.map((r) => (
        <li key={r.code} className="flex items-center gap-3 py-2">
          {isLogoName(r.code) ? <Logo name={r.code} /> : <Avatar name={r.name} />}
          <span className="min-w-0 flex-1 truncate text-ui text-strong">{r.name}</span>
          <span className="text-ui text-body tabular-nums">{r.amount}</span>
        </li>
      ))}
    </ul>
  );
}
