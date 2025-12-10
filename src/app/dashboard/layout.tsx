export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-screen w-screen bg-neutral-950 text-neutral-200 font-sans overflow-hidden">
      {children}
    </div>
  );
}
