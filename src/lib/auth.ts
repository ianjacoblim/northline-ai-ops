import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffProfile = { id: string; email: string; full_name: string | null; role: "admin" | "staff" | "pending" };

/** Returns the signed-in user's Supabase client and staff profile, or redirects to /login. */
export async function requireStaff() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile: (profile ?? null) as StaffProfile | null };
}

export function isApproved(profile: StaffProfile | null) {
  return profile?.role === "admin" || profile?.role === "staff";
}
