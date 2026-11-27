import { redirect } from "next/navigation";

export default function Home() {
  // As specified in docs/ARCHITECTURE.md: Home is Products, not a dashboard
  redirect("/catalog/products");
}
