// Pages where an RA fills in their own record: only RAs with a record get in.
import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import type { Me } from "@/lib/data";
import { raQuery } from "@/lib/ra.functions";

type Context = { me: Me; queryClient: QueryClient };
export const ownPage = {
  beforeLoad: ({ context }: { context: Context }) => {
    if (context.me.role !== "research_associate" || !context.me.raId) throw redirect({ to: "/app/research" });
  },
  loader: async ({ context }: { context: Context }) => {
    await context.queryClient.ensureQueryData(raQuery(context.me.raId!));
  },
};
