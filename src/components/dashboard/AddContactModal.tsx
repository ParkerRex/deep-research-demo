"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createLead } from "@/actions/create-lead";
import { XIcon } from "../Icons";

function isValidEmailLike(value: string) {
  // Keep it permissive; server action normalizes and accepts any string.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function AddContactModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmed = useMemo(
    () => ({
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    }),
    [email, firstName, lastName],
  );

  if (!open) return null;

  const canSubmit =
    trimmed.email.length > 0 ||
    (trimmed.firstName.length > 0 && trimmed.lastName.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add contact"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 shadow-[0_40px_120px_rgba(0,0,0,0.7)] rounded-sm">
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-900">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              New lead
            </div>
            <h3 className="text-xl font-serif text-white mt-1">Add contact</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-500 hover:text-white transition-colors"
            aria-label="Close"
            disabled={isSubmitting}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form
          className="px-6 py-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const nextEmail = trimmed.email;
            const nextFirst = trimmed.firstName;
            const nextLast = trimmed.lastName;

            if (!nextEmail && !(nextFirst && nextLast)) {
              setError("Enter an email or a first and last name.");
              return;
            }

            if (nextEmail && !isValidEmailLike(nextEmail)) {
              setError("That email doesn’t look valid.");
              return;
            }

            setError(null);
            setIsSubmitting(true);
            try {
              const formData = new FormData();
              if (nextEmail) formData.append("email", nextEmail);
              if (nextFirst) formData.append("firstName", nextFirst);
              if (nextLast) formData.append("lastName", nextLast);

              const result = await createLead(formData);
              router.push(`/dashboard?leadId=${result.leadId}`);
              router.refresh();
              onClose();
            } catch (err) {
              console.error("Error creating lead:", err);
              setError(
                err instanceof Error
                  ? err.message
                  : "Something went wrong — please try again.",
              );
            } finally {
              setIsSubmitting(false);
            }
          }}
        >
          <div>
            <label
              htmlFor="add-contact-email"
              className="block text-xs font-medium text-neutral-400 mb-2 tracking-[0.2em] uppercase"
            >
              Email (optional)
            </label>
            <input
              id="add-contact-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full px-4 py-3 border border-neutral-800 bg-neutral-900/40 text-neutral-100 outline-none placeholder-neutral-600 focus:border-neutral-700 transition-colors rounded-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-contact-firstName"
                className="block text-xs font-medium text-neutral-400 mb-2 tracking-[0.2em] uppercase"
              >
                First name
              </label>
              <input
                id="add-contact-firstName"
                type="text"
                placeholder="First"
                className="w-full px-4 py-3 border border-neutral-800 bg-neutral-900/40 text-neutral-100 outline-none placeholder-neutral-600 focus:border-neutral-700 transition-colors rounded-sm"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
            <div>
              <label
                htmlFor="add-contact-lastName"
                className="block text-xs font-medium text-neutral-400 mb-2 tracking-[0.2em] uppercase"
              >
                Last name
              </label>
              <input
                id="add-contact-lastName"
                type="text"
                placeholder="Last"
                className="w-full px-4 py-3 border border-neutral-800 bg-neutral-900/40 text-neutral-100 outline-none placeholder-neutral-600 focus:border-neutral-700 transition-colors rounded-sm"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {error ? (
            <div className="text-sm text-red-300 border border-red-900/50 bg-red-950/20 px-3 py-2 rounded-sm">
              {error}
            </div>
          ) : null}

          <div className="pt-2 flex items-center justify-between">
            <p className="text-xs text-neutral-500">
              Provide email or full name to start research.
            </p>
            <button
              type="submit"
              className="px-4 py-2 bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-neutral-200 transition-colors rounded-sm disabled:opacity-50 disabled:hover:bg-white"
              disabled={!canSubmit || isSubmitting}
            >
              {isSubmitting ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
