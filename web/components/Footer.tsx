import { Logo } from "./brand/Logo";
import { GITHUB } from "./Header";

export function Footer() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-page flex-col gap-4 px-5 py-8 text-sm text-mist sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span className="flex items-center gap-2.5">
          <Logo size={20} />
          Darwin, built for Build with CMC Round 2. MIT licensed.
        </span>
        <span className="flex gap-6">
          <a href={GITHUB} target="_blank" rel="noreferrer" className="transition-colors hover:text-bone">
            Source code
          </a>
          <a href={`${GITHUB}/blob/main/docs/CMC_API_FEEDBACK.md`} target="_blank" rel="noreferrer" className="transition-colors hover:text-bone">
            API feedback
          </a>
        </span>
      </div>
    </footer>
  );
}
