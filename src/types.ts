export type LeadStatus =
  | "lead"
  | "qualified"
  | "viewing"
  | "offer"
  | "buyer"
  | "closed";

export type ClientIntent = "buy" | "sell" | "invest";

export interface SocialPost {
  platform: string;
  content: string;
  date: string;
  sentiment: "positive" | "neutral" | "negative";
}

export interface FamilyMember {
  relation: "spouse" | "child";
  name?: string;
  age?: number;
  notes?: string;
}

export interface Thread {
  id: string;
  title: string;
  type: "research" | "chat" | "cma" | "enrichment";
  messages: ChatMessage[];
}

export interface Buyer {
  id: string;
  email: string;
  status: LeadStatus;
  intent: ClientIntent; // New field
  firstName: string;
  lastName: string;
  marriageStatus: boolean;
  spouseName?: string;
  placeOfWork: string;
  jobTitle?: string;
  currentProperties: {
    address: string;
    estimatedValue: string;
    type: string;
  }[];
  kids: FamilyMember[];
  social: {
    handle?: string;
    posts: SocialPost[];
    recentLocation?: string;
  };
  assets: {
    estimatedNetWorth: string;
    buyingPower: "High" | "Medium" | "Low";
    vehicles?: string[];
  };
  strategy: {
    compliment: string;
    commonGround: string;
    suggestedApproach: string;
  };
  timeline: TimelineEvent[];
  threads: Thread[]; // New field for multi-threaded chat
  researchProgress: {
    osint: "pending" | "scanning" | "complete";
    gemini: "pending" | "analyzing" | "complete";
    logs: string[];
  };
  enrichmentStatus?:
    | "idle"
    | "running"
    | "needs_confirmation"
    | "applied"
    | "error";
  enrichmentDraft?: {
    draftId: string;
    createdAt: string;
    status: "running" | "needs_confirmation" | "applied" | "error";
    proposedChanges: Array<{
      path: string;
      oldValue: string;
      newValue: string;
      confidence: number;
      evidenceCites: number[];
    }>;
    extractedFields: Record<string, unknown>;
    citationMap?: Record<
      string,
      { title?: string; url?: string; snippet?: string }
    >;
    model?: string;
    error?: string;
  };
  enrichmentAppliedAt?: string | null;
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  type: "inquiry" | "research" | "email" | "call" | "viewing" | "note" | "cma";
  description: string;
  timestamp: string;
}

export interface Listing {
  id: string;
  address: string;
  price: string;
  beds: number;
  baths: number;
  sqft: number;
  image: string;
  tags: string[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "model" | "system";
  text: string;
  timestamp: Date;
}
