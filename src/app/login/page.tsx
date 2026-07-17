import { redirect } from "next/navigation";
import { getActor } from "@/lib/security/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getActor()) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 text-neutral-100">
      <section className="w-full max-w-sm rounded-xl border border-neutral-800 bg-neutral-900/60 p-8 shadow-2xl">
        <p className="text-sm font-medium text-neutral-400">Aura</p>
        <h1 className="mt-2 text-2xl font-semibold">Sign in</h1>
        <p className="mb-8 mt-2 text-sm text-neutral-400">
          Use your workspace credentials to continue.
        </p>
        <LoginForm />
      </section>
    </main>
  );
}
