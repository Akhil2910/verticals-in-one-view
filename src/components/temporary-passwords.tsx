// The temporary passwords of logins just made, shown once.
import { Download, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { downloadXlsx } from "@/lib/xlsx";

export type Login = { name: string; email: string; password: string };

export function TemporaryPasswords({ logins, file, onClose }: { logins: Login[]; file: string; onClose: () => void }) {
  return (
    <Dialog open={!!logins.length} onOpenChange={(o) => !o && onClose()}>
      {/* Not closed by a stray click: the passwords are never shown again. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <div className="space-y-4">
          <div><DialogTitle className="flex items-center gap-2 font-serif text-xl"><KeyRound className="h-5 w-5 text-brand" />Temporary passwords</DialogTitle><DialogDescription className="mt-1">Save these now, as they are not shown again. Each person chooses their own password at first sign-in.</DialogDescription></div>
          <table className="w-full text-sm"><tbody>{logins.map((l) => <tr key={l.email} className="border-b"><td className="py-2 pr-3">{l.name}<div className="break-all text-xs text-muted-foreground">{l.email}</div></td><td className="py-2 font-mono">{l.password}</td></tr>)}</tbody></table>
          <Button variant="outline" onClick={() => downloadXlsx(file, "Logins", ["Name", "Email", "Temporary password"], logins.map((l) => [l.name, l.email, l.password]))}><Download className="h-4 w-4" />Download Excel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
