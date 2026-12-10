import type { Metadata } from "next";
import { NewValuationForm } from "@/components/valuation/studio/NewValuationForm";

export const metadata: Metadata = { title: "New valuation" };

export default function NewValuationPage() {
  return <NewValuationForm />;
}
