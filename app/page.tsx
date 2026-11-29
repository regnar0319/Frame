import { redirect } from "next/navigation";
import EmptyPage from "@/components/empty-page";

export default function Page() {
  if (process.env.NODE_ENV === "development") {
    redirect("/home");
  }
  return <EmptyPage />;
}
