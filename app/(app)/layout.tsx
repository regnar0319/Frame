import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/queries/profiles";
import { Sidebar } from "@/components/features/Sidebar";
import { Topbar } from "@/components/features/Topbar";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // In production, unauthenticated users are strictly redirected to /login
  if (!user && process.env.NODE_ENV !== "development") {
    redirect("/login");
  }

  let profile = null;

  if (user) {
    // Fetch authenticated user's profile through getMyProfile, falling back to direct ID match
    try {
      profile = await getMyProfile(supabase);
    } catch {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      profile = data;
    }
    if (!profile) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      profile = data;
    }
  }

  // Safe demo profile used only in development preview mode when unauthenticated
  const name = user ? (profile?.full_name ?? "Crewline Member") : "Aditi Rao";
  const username = user ? (profile?.username ?? "") : "aditi";
  const avatar = user ? (profile?.avatar_url ?? null) : "/images/aditi.jpg";

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar (hidden below md) and Mobile bottom tab bar */}
      <Sidebar
        name={name}
        username={username}
        avatar={avatar}
        profile={profile}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar with mobile drawer trigger, collapsible search, and notification indicator */}
        <Topbar
          hasUnreadNotifications={true}
          name={name}
          username={username}
          avatar={avatar}
          profile={profile}
        />
        {/* Main content area with pb-24 on mobile so bottom tab bar never covers content */}
        <main className="flex-1 overflow-y-auto bg-canvas p-4 pb-24 md:p-6 md:pb-6">
          {children}
        </main>
      </div>
    </div>
  );
}
