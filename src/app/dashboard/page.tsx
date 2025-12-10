"use client";

import AgentDashboard from "@/components/AgentDashboard";
import type { Buyer } from "@/types";

// Demo Leads Data (shown immediately)
const INITIAL_LEADS: Buyer[] = [
  {
    id: "b1",
    email: "archived-contact@example.invalid",
    status: "qualified",
    intent: "buy",
    firstName: "Sarah",
    lastName: "Chen",
    marriageStatus: true,
    spouseName: "David",
    placeOfWork: "Nebula AI",
    jobTitle: "VP of Engineering",
    currentProperties: [
      {
        address: "123 Tech Hub Dr, SF",
        estimatedValue: "$1.8M",
        type: "Condo",
      },
    ],
    kids: [{ relation: "child", age: 4, notes: "Preschool age" }],
    social: {
      handle: "@schen_code",
      recentLocation: "San Francisco",
      posts: [
        {
          platform: "Twitter",
          content: "Excited for the new chapter in LA! ☀️",
          date: "2 days ago",
          sentiment: "positive",
        },
        {
          platform: "LinkedIn",
          content: "Proud to announce our Series B funding.",
          date: "1 week ago",
          sentiment: "positive",
        },
      ],
    },
    assets: {
      estimatedNetWorth: "$4.5M - $6M",
      buyingPower: "High",
      vehicles: ["Tesla Model X"],
    },
    strategy: {
      compliment: "Her rapid ascent to VP level at Nebula AI.",
      commonGround: "Interest in sustainable tech architecture.",
      suggestedApproach:
        "Focus on modern amenities and home automation potential.",
    },
    timeline: [
      {
        id: "t1",
        type: "inquiry",
        description: "Liked listing 8840 Lookout Mtn",
        timestamp: "2023-10-25T09:00:00Z",
      },
      {
        id: "t2",
        type: "research",
        description: "AI Dossier Generated",
        timestamp: "2023-10-25T09:01:00Z",
      },
    ],
    researchProgress: {
      osint: "complete",
      gemini: "complete",
      logs: [
        "[OSINT] Scraped LinkedIn: Found Nebula AI connection.",
        "[OSINT] Cross-ref Twitter: Moving signal detected.",
        "[GEMINI] Synthesizing wealth indicators...",
        "[GEMINI] Dossier complete.",
      ],
    },
    threads: [
      {
        id: "thread1",
        title: "Research Logs",
        type: "research",
        messages: [],
      },
      {
        id: "thread2",
        title: "Strategy Assistant",
        type: "chat",
        messages: [
          {
            id: "m1",
            role: "model",
            text: "I've analyzed Sarah's profile. She's a high-intent buyer. How can I help?",
            timestamp: new Date("2023-10-25T09:05:00Z"),
          },
        ],
      },
    ],
    createdAt: "2023-10-25T09:00:00Z",
  },
];

export default function DashboardPage() {
  return <AgentDashboard leads={INITIAL_LEADS} />;
}
