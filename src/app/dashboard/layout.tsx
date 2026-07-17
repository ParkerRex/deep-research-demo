import { redirect } from "next/navigation";
import { logout } from "@/actions/auth";
import { getActor } from "@/lib/security/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await getActor())) {
    redirect("/login");
  }

  return (
    <div className="h-screen w-screen bg-neutral-950 text-neutral-200 font-sans overflow-hidden">
      <form action={logout} className="fixed right-4 top-4 z-50">
        <button
          className="rounded-md border border-neutral-700 bg-neutral-900/90 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:border-neutral-500 hover:text-neutral-100"
          type="submit"
        >
          Sign out
        </button>
      </form>
      {children}
    </div>
  );
}
