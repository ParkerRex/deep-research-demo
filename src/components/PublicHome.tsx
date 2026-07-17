"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Listing } from "@/types";
import { HeartIcon, SearchIcon, XIcon } from "./Icons";

interface PublicHomeProps {
  listings: Listing[];
}

export default function PublicHome({ listings }: PublicHomeProps) {
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [showModal, setShowModal] = useState(false);

  const handleLike = (listing: Listing) => {
    setSelectedListing(listing);
    setShowModal(true);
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
          <Link
            href="/login"
            className="px-4 py-2 border border-white/15 hover:border-white/30 hover:bg-white/5 text-sm font-medium transition-colors"
          >
            Sign In
          </Link>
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
            A read-only gallery of fictional listings for the Aura open-source
            demo.
          </p>
          <div className="mb-6 border border-white/15 bg-black/35 px-3 py-1.5 text-[11px] uppercase tracking-[0.2em] text-white/65 backdrop-blur-md">
            Synthetic data only
          </div>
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
                  aria-label={`View access details for ${listing.address}`}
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

      {/* Listing access modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-[#0B0B0C] w-full max-w-md p-8 relative border border-white/12 shadow-[0_40px_120px_rgba(0,0,0,0.7)] transition-all duration-500">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors"
              aria-label="Close"
            >
              <XIcon className="w-6 h-6" />
            </button>

            <div className="text-center mb-8">
              <div className="w-12 h-12 border border-white/15 text-white flex items-center justify-center mx-auto mb-4">
                <HeartIcon className="w-6 h-6" />
              </div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/45 mb-3">
                Synthetic listing
              </div>
              <h3 className="text-2xl font-serif font-medium mb-2">
                {selectedListing?.address ?? "Demo listing"}
              </h3>
              <p className="text-white/60">
                This public gallery is read-only. Authenticated operators can
                create and manage synthetic demo records from their workspace.
              </p>
            </div>

            <Link
              href="/login"
              className="w-full bg-white text-black hover:bg-white/90 font-medium py-3 transition-colors flex items-center justify-center gap-2 tracking-wide"
            >
              Sign in to operator workspace
            </Link>
            <p className="text-xs text-center text-white/45 mt-6">
              No personal information is collected from this page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
