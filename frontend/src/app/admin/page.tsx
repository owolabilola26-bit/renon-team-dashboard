import { redirect } from "next/navigation";

/** Approvals and member management now live on the Team Members page. This keeps old links working. */
export default function AdminPage() {
  redirect("/team");
}
