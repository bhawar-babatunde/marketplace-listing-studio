import { redirect } from "next/navigation";

export default function Home() {
  // As specified in BUILD_SPEC.md Section 1A: Home is Products, not a dashboard
  redirect("/catalog/products");
}
