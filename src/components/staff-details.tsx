// The details printed on a person's work done report, filled in by the person or by an admin.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Labelled } from "@/components/ra/common";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { StaffDetails } from "@/lib/work";
import { getDetails, saveDetails } from "@/lib/work.functions";

/** Inside a dialog. `userId` null means the signed-in person. */
export function DetailsDialog({ userId, onDone }: { userId: string | null; onDone: () => void }) {
  const { data, error } = useQuery({ queryKey: ["work", "details", userId], queryFn: () => getDetails({ data: { user_id: userId } }), gcTime: 0 });
  return (
    <div className="space-y-4">
      <div><DialogTitle className="font-serif">{data?.name ?? "Details"}</DialogTitle><DialogDescription>Printed at the top of the work done report. Months already exported keep the details they were exported with.</DialogDescription></div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {data && <DetailsForm userId={userId} start={data.details} onDone={onDone} />}
    </div>
  );
}

function DetailsForm({ userId, start, onDone }: { userId: string | null; start: StaffDetails; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveDetails({ data: { user_id: userId, details: f } });
      await qc.invalidateQueries({ queryKey: ["work"] });
      toast.success("Details saved");
      onDone();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  const field = (k: keyof StaffDetails, placeholder: string) => <Input required={k === "designation"} maxLength={120} placeholder={placeholder} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />;
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Designation" required>{field("designation", "e.g. IT Associate")}</Labelled>
        <Labelled label="Employee ID">{field("employee_id", "If you have one")}</Labelled>
        <Labelled label="Section or vertical">{field("section", "e.g. Establishment")}</Labelled>
        <Labelled label="Reporting to">{field("reporting_to", "Name of your officer")}</Labelled>
      </div>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save details</Button></div>
    </form>
  );
}
