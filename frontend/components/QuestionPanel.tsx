import { AlertTriangle } from "lucide-react";

export default function QuestionPanel({ questions }: { questions: string[] }) {
  if (questions.length === 0) return null;
  return (
    <section className="flex items-start gap-3 rounded-xl border border-warning-text bg-warning-bg p-3 text-warning-text" aria-label="Questions from the reader">
      <AlertTriangle size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-1">
        {questions.map((q) => (
          <p key={q}>
            <strong>Clarification needed:</strong> {q}
          </p>
        ))}
      </div>
    </section>
  );
}
