"use client";

import { useActionState } from "react";
import { type LoginState, login } from "@/actions/auth";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <label className="block space-y-2">
        <span className="text-sm font-medium text-neutral-300">Workspace</span>
        <input
          autoComplete="organization"
          className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-100 outline-none focus:border-neutral-500"
          name="workspace"
          required
          type="text"
        />
      </label>
      <label className="block space-y-2">
        <span className="text-sm font-medium text-neutral-300">Email</span>
        <input
          autoComplete="username"
          className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-100 outline-none focus:border-neutral-500"
          name="email"
          required
          type="email"
        />
      </label>
      <label className="block space-y-2">
        <span className="text-sm font-medium text-neutral-300">Password</span>
        <input
          autoComplete="current-password"
          className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-100 outline-none focus:border-neutral-500"
          name="password"
          required
          type="password"
        />
      </label>
      {state.error ? (
        <p aria-live="polite" className="text-sm text-red-400">
          {state.error}
        </p>
      ) : null}
      <button
        className="w-full rounded-md bg-neutral-100 px-4 py-2 font-medium text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
