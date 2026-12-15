import { AlertCircle } from "lucide-react";

export function SafetyNotice() {
  const tips = [
    "Never pay a fee just to view a property.",
    "Take a friend or someone you trust with you to every viewing.",
    "Walk through the whole home and its surroundings, and check it matches the listing.",
    "Before paying anything, ask a lawyer to run an official search at the Lands Commission to confirm who owns the land.",
    "Check that the agent is licensed by the Real Estate Agency Council.",
    "Only transfer money to an account you have confirmed belongs to the owner or their lawful representative, and always get a receipt.",
  ];

  return (
    <section className="mt-6 rounded-md border border-orange-200 bg-orange-50 p-5">
      <h2 className="mb-4 flex items-center gap-2 font-headline text-headline-md text-orange-900">
        <AlertCircle className="size-5" aria-hidden />
        Stay safe when viewing and paying
      </h2>
      <ul className="space-y-2">
        {tips.map((tip, idx) => (
          <li key={idx} className="flex gap-3 font-data text-data-sm text-orange-900">
            <span className="shrink-0 font-semibold text-orange-700">{idx + 1}.</span>
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
