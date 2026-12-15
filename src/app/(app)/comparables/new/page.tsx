import type { Metadata } from "next";
import { NewValuationForm } from "@/components/valuation/studio/NewValuationForm";

export const metadata: Metadata = { title: "New valuation", description: "Tell us about the home you want to value, from its location and rooms to its tenure, title, facilities and photographs, and we’ll line up comparables for you." };

export default function NewValuationPage() {
  return <NewValuationForm />;
}
