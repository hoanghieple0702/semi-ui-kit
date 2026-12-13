import { Logo } from "@semi/ui/logos";

export default function LogoBasic() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Logo name="vcb" title="Vietcombank" />
      <Logo name="tcb" title="Techcombank" />
      <Logo name="momo" title="MoMo" />
      <Logo name="highlands" title="Highlands Coffee" />
      <Logo name="react" title="React" />
      <Logo name="github" size="lg" title="GitHub" />
    </div>
  );
}
