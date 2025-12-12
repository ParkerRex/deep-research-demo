"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import type React from "react";
import { useState } from "react";
import { checkLeadEmail, createLead } from "@/actions/create-lead";
import type { Listing } from "@/types";
import { AgentActivityLoader } from "./AgentActivityLoader";
import { HeartIcon, SearchIcon, XIcon } from "./Icons";

interface PublicHomeProps {
  listings: Listing[];
  onInterest: (email: string, listingId: string) => void;
  isGenerating: boolean;
}

export default function PublicHome({
  listings,
}: Omit<PublicHomeProps, "onInterest" | "isGenerating">) {
  const router = useRouter();
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [email, setEmail] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [alreadyHeardFromYou, setAlreadyHeardFromYou] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const handleLike = (listing: Listing) => {
    setSelectedListing(listing);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email && selectedListing) {
      setSubmitMessage(null);

      const normalizedEmail = email.trim().toLowerCase();
      const { exists } = await checkLeadEmail(normalizedEmail);
      setAlreadyHeardFromYou(exists);

      setIsGenerating(true);

      // Artificial delay to let the agent animation play out
      // 5 steps * 1.2s + 0.8s pause = 6.8s
      await new Promise((resolve) => setTimeout(resolve, exists ? 1200 : 6800));

      const formData = new FormData();
      formData.append("email", normalizedEmail);
      formData.append("listingId", selectedListing.id);

      try {
        const result = await createLead(formData);
        if (result.alreadyExisted) {
          setSubmitMessage(
            "We already have your request — we’ll reach out shortly.",
          );
        } else {
          setSubmitMessage("Got it — generating your full details now.");
        }

        // In the demo, we route to the agent dashboard after capture.
        router.push(`/dashboard?leadId=${result.leadId}`);
        setShowModal(false);
      } catch (error) {
        console.error("Error creating lead:", error);
        setSubmitMessage("Something went wrong — please try again.");
        // Ideally show error toast
      } finally {
        setIsGenerating(false);
      }
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0B0B0C] text-[#F5F5F5]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0B0B0C]/75 backdrop-blur-md border-b border-white/10 py-5 px-6 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 border border-white/15 flex items-center justify-center text-white font-semibold font-serif tracking-tight">
            A
          </div>
          <span className="font-semibold tracking-tight text-lg">
            Aura Estates
          </span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-xs font-medium text-white/60 tracking-[0.2em] uppercase">
          <span className="text-white cursor-pointer">Buy</span>
          <span className="hover:text-white cursor-pointer transition-colors">
            Rent
          </span>
          <span className="hover:text-white cursor-pointer transition-colors">
            Sell
          </span>
          <span className="hover:text-white cursor-pointer transition-colors">
            Agents
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="p-2 border border-white/10 hover:border-white/25 hover:bg-white/5 transition-colors"
            aria-label="Search"
          >
            <SearchIcon className="w-5 h-5 text-white/80" />
          </button>
          <button
            type="button"
            className="px-4 py-2 border border-white/15 hover:border-white/30 hover:bg-white/5 text-sm font-medium transition-colors"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Hero */}
      <div className="relative h-[68vh] bg-black">
        <Image
          src="https://picsum.photos/id/193/1600/900"
          className="object-cover filter brightness-[0.55] contrast-[1.05] saturate-[0.9]"
          alt="Luxury Home"
          fill
          priority
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex flex-col justify-center items-center text-center px-6">
          <h1 className="text-5xl md:text-7xl font-serif mb-6 tracking-tight text-white">
            Find your place.
          </h1>
          <p className="max-w-2xl text-sm md:text-base text-white/70 tracking-wide mb-6">
            Quiet luxury listings, curated for discretion and clarity.
          </p>
          <div className="w-full max-w-3xl border border-white/15 bg-black/35 backdrop-blur-md p-2 flex shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
            <input
              type="text"
              placeholder="Address, Neighborhood, City, ZIP"
              className="flex-1 bg-transparent px-4 py-3 text-white outline-none placeholder-white/40"
            />
            <button
              type="button"
              className="bg-white text-black hover:bg-white/90 px-8 py-3 font-medium transition-colors tracking-wide"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Listings Grid */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            <div className="text-xs tracking-[0.2em] uppercase text-white/50">
              Featured
            </div>
            <h2 className="text-3xl md:text-4xl font-serif tracking-tight mt-2">
              Trending Listings
            </h2>
          </div>
          <div className="hidden md:block text-sm text-white/60 max-w-md text-right">
            Sharper filters. Cleaner comps. Faster decisions.
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {listings.map((listing) => (
            <div key={listing.id} className="group cursor-pointer">
              <div className="relative overflow-hidden aspect-4/3 mb-4 border border-white/10 bg-black">
                <Image
                  src={listing.image}
                  alt={listing.address}
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  fill
                />
                <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLike(listing);
                  }}
                  className="absolute top-3 right-3 p-2 border border-white/20 bg-black/30 backdrop-blur-md hover:bg-black/40 hover:border-white/35 text-white transition-colors"
                  aria-label="Save listing"
                >
                  <HeartIcon className="w-5 h-5" />
                </button>
                <div className="absolute bottom-3 left-3 flex gap-2">
                  {listing.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 border border-white/15 bg-black/35 backdrop-blur-sm text-white/90 text-[11px] tracking-wide"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-2xl font-medium text-white tracking-tight">
                    {listing.price}
                  </h3>
                  <p className="text-white/60 mt-2 text-sm tracking-wide">
                    {listing.beds} bds | {listing.baths} ba |{" "}
                    {listing.sqft.toLocaleString()} sqft
                  </p>
                  <p className="text-white/90 font-medium mt-2 truncate tracking-wide">
                    {listing.address}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Lead Capture Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-[#0B0B0C] w-full max-w-md p-8 relative border border-white/12 shadow-[0_40px_120px_rgba(0,0,0,0.7)] transition-all duration-500">
            {!isGenerating && (
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors"
                aria-label="Close"
              >
                <XIcon className="w-6 h-6" />
              </button>
            )}

            {isGenerating ? (
              <div className="py-4">
                <AgentActivityLoader
                  onComplete={() => {
                    // The actual action is triggered in the effect or handled by the parent if needed.
                    // But here, we just want to show the loader.
                    // Since createLead is a server action that redirects, we can't easily "pause" it here
                    // unless we wrap it.
                    // We will rely on the "Activity" state handling inside the component logic above.
                  }}
                />
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <div className="w-12 h-12 border border-white/15 text-white flex items-center justify-center mx-auto mb-4">
                    <HeartIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-2xl font-serif font-medium mb-2">
                    Unlock Full Details
                  </h3>
                  <p className="text-white/60">
                    Enter your email to save this home and get a comprehensive
                    Comparative Market Analysis (CMA).
                  </p>
                  {alreadyHeardFromYou && (
                    <p className="text-xs text-white/70 mt-4">
                      We already heard from you — we’ll reach out shortly.
                    </p>
                  )}
                  {submitMessage && (
                    <p className="text-xs text-white/70 mt-4">
                      {submitMessage}
                    </p>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="email-input"
                      className="block text-xs font-medium text-white/60 mb-2 tracking-[0.2em] uppercase"
                    >
                      Email Address
                    </label>
                    <input
                      id="email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-4 py-3 border border-white/12 bg-black/30 text-white outline-none placeholder-white/40 focus:border-white/25 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="w-full bg-white text-black hover:bg-white/90 font-medium py-3 transition-colors flex items-center justify-center gap-2 tracking-wide"
                  >
                    See Full Details
                  </button>
                </form>
                <p className="text-xs text-center text-white/45 mt-6">
                  By continuing, you agree to Aura's Terms of Service and
                  Privacy Policy.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
