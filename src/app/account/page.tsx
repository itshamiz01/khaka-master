import { redirect } from "next/navigation";

// The account screen was split into /orders (tracking) and /profile (identity +
// saved designs) to match the five-tab customer shell. Old links keep working.
export default function AccountPage() {
  redirect("/profile");
}
