import { HelpCircle } from "lucide-react";

export default function QuestionPanel({ questions }: { questions: string[] }) {
  if (questions.length === 0) return null;
  return (
    <section className="card border-warning-text bg-warning-bg p-4 text-warning-text" aria-label="Questions from the reader">
      <h2 className="flex items-center gap-2 font-semibold">
        <HelpCircle size={20} aria-hidden="true" />
        Check these
      </h2>
      <ul className="mt-2 list-disc pl-6">
        {questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
    </section>
  );
}
