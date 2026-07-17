import PublicHome from "@/components/PublicHome";
import type { Listing } from "@/types";

const LISTINGS: Listing[] = [
  {
    id: "l1",
    address: "100 Example Avenue, Demo Beach",
    price: "$2,895,000",
    beds: 3,
    baths: 3,
    sqft: 2450,
    image: "https://picsum.photos/id/122/800/600",
    tags: ["Views", "Modern", "Pool"],
  },
  {
    id: "l2",
    address: "200 Sample Boulevard, Demo Beach",
    price: "$5,450,000",
    beds: 5,
    baths: 6,
    sqft: 4800,
    image: "https://picsum.photos/id/123/800/600",
    tags: ["Historic", "Gated", "Guest House"],
  },
  {
    id: "l3",
    address: "300 Fictional Lane, Demo Beach",
    price: "$1,750,000",
    beds: 4,
    baths: 3,
    sqft: 3100,
    image: "https://picsum.photos/id/124/800/600",
    tags: ["Garden", "Large Lot"],
  },
];

export default function Home() {
  return (
    <div className="h-screen w-screen bg-[#050505] font-sans text-white overflow-hidden flex flex-col">
      <PublicHome listings={LISTINGS} />
    </div>
  );
}
