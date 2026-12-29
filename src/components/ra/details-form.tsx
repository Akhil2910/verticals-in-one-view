// What a Research Associate fills in at first sign-in, before anything else in the tracker.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { verticalsQuery } from "@/lib/data";
import { fillMyDetails, myDetailsToFill } from "@/lib/ra.functions";
import { indiaNow } from "@/lib/room";
import { card, Labelled, selectCls } from "./common";

export function DetailsForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["ra", "details"], queryFn: () => myDetailsToFill() });
  const { data: verticals } = useQuery(verticalsQuery);
  const [f, setF] = useState({ name: null as string | null, designation: "RA", vertical_id: "", joining_date: "" });
  const [busy, setBusy] = useState(false);
  const name = f.name ?? mine.data?.name ?? "";
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await fillMyDetails({ data: { name, designation: f.designation as "RA" | "SRA", vertical_id: f.vertical_id, joining_date: f.joining_date } });
      toast.success("Details saved");
      qc.removeQueries({ queryKey: ["ra"] });
      // Moving on loads the login again, which now has its own page.
      await router.navigate({ to: "/app/research/$id", params: { id }, replace: true });
      await router.invalidate();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader eyebrow="Welcome" title="Your details" description="Fill in your details to open your page." />
      <form onSubmit={save} className={`${card} grid gap-4 p-5 sm:grid-cols-2`}>
        <Labelled label="Name" required><Input required maxLength={120} value={name} onChange={set("name")} /></Labelled>
        <Labelled label="Designation" required {...(mine.data?.designation ? { hint: "Set by the IT admin" } : {})}>
          <select className={selectCls} value={mine.data?.designation ?? f.designation} disabled={!!mine.data?.designation} onChange={set("designation")}><option value="RA">Research Associate (RA)</option><option value="SRA">Senior Research Associate (SRA)</option></select>
        </Labelled>
        <Labelled label="Date of joining NIUM" required><Input type="date" required max={indiaNow().date} value={f.joining_date} onChange={set("joining_date")} /></Labelled>
        <Labelled label="Unit (vertical)" required><select required className={selectCls} value={f.vertical_id} onChange={set("vertical_id")}><option value="">Choose</option>{verticals?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Labelled>
        <p className="text-sm text-muted-foreground sm:col-span-2">Check these before saving. After this, only the IT admin can change these details.</p>
        <div className="flex justify-end sm:col-span-2"><Button disabled={busy || !mine.data}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save my details</Button></div>
      </form>
    </div>
  );
}
