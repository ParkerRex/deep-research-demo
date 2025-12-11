"use client";

import Image from "next/image";
import type React from "react";
import { useState } from "react";
import { createLead } from "@/actions/create-lead";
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
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [email, setEmail] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleLike = (listing: Listing) => {
    setSelectedListing(listing);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email && selectedListing) {
      setIsGenerating(true);

      // Artificial delay to let the agent animation play out
      // 5 steps * 1.2s + 0.8s pause = 6.8s
      await new Promise((resolve) => setTimeout(resolve, 6800));

      const formData = new FormData();
      formData.append("email", email);
      formData.append("listingId", selectedListing.id);

      try {
        await createLead(formData);
      } catch (error) {
        console.error("Error creating lead:", error);
        setIsGenerating(false);
        // Ideally show error toast
      }
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-white text-gray-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100 py-4 px-6 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center text-white font-bold font-serif">
            A
          </div>
          <span className="font-semibold tracking-tight text-lg">
            Aura Estates
          </span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-500">
          <span className="text-black cursor-pointer">Buy</span>
          <span className="hover:text-black cursor-pointer">Rent</span>
          <span className="hover:text-black cursor-pointer">Sell</span>
          <span className="hover:text-black cursor-pointer">Agents</span>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="p-2 hover:bg-gray-100 rounded-full">
            <SearchIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            className="px-4 py-2 bg-black text-white rounded-full text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Hero */}
      <div className="relative h-[60vh] bg-gray-100">
        <Image
          src="https://picsum.photos/id/193/1600/900"
          className="object-cover filter brightness-[0.85]"
          alt="Luxury Home"
          fill
          priority
        />
        <div className="absolute inset-0 flex flex-col justify-center items-center text-white text-center px-4">
          <h1 className="text-5xl md:text-7xl font-serif mb-6 tracking-tight">
            Find your place.
          </h1>
          <div className="w-full max-w-2xl bg-white rounded-full p-2 flex shadow-2xl">
            <input
              type="text"
              placeholder="Address, Neighborhood, City, ZIP"
              className="flex-1 bg-transparent px-6 py-3 text-gray-900 outline-none placeholder-gray-400"
            />
            <button
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-8 py-3 font-medium transition-colors"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Listings Grid */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-serif mb-8">Trending Listings</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {listings.map((listing) => (
            <div key={listing.id} className="group cursor-pointer">
              <div className="relative overflow-hidden rounded-xl aspect-[4/3] mb-4">
                <Image
                  src={listing.image}
                  alt={listing.address}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  fill
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLike(listing);
                  }}
                  className="absolute top-3 right-3 p-2 bg-white/20 backdrop-blur-md hover:bg-white text-white hover:text-red-500 rounded-full transition-all"
                >
                  <HeartIcon className="w-5 h-5" />
                </button>
                <div className="absolute bottom-3 left-3 flex gap-2">
                  {listing.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-black/50 backdrop-blur-sm text-white text-xs rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-2xl font-medium text-gray-900">
                    {listing.price}
                  </h3>
                  <p className="text-gray-500 mt-1">
                    {listing.beds} bds | {listing.baths} ba |{" "}
                    {listing.sqft.toLocaleString()} sqft
                  </p>
                  <p className="text-gray-900 font-medium mt-1 truncate">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md p-8 relative shadow-2xl transition-all duration-500">
            {!isGenerating && (
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900"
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
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <HeartIcon fill="currentColor" className="w-6 h-6" />
                  </div>
                  <h3 className="text-2xl font-serif font-medium mb-2">
                    Unlock Full Details
                  </h3>
                  <p className="text-gray-500">
                    Enter your email to save this home and get a comprehensive
                    Comparative Market Analysis (CMA).
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="email-input"
                      className="block text-sm font-medium text-gray-700 mb-1"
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
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition-all flex items-center justify-center gap-2"
                  >
                    See Full Details
                  </button>
                </form>
                <p className="text-xs text-center text-gray-400 mt-6">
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
