import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import { SITE } from "@/utils/site";

export default function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <article className="page max-w-3xl">
      <Link href="/" className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-fg">
        <FiArrowLeft /> Home
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-subtle">Last updated {SITE.legalUpdated}</p>
      <p className="mt-6 text-[17px] leading-8 text-muted">{intro}</p>
      <div className="prose-legal mt-4">{children}</div>
      <div className="mt-12 rounded-2xl border border-line bg-surface p-5 text-sm leading-6 text-muted">
        Questions about this page? Email{" "}
        <a href={`mailto:${SITE.contactEmail}`} className="link">
          {SITE.contactEmail}
        </a>
        .
      </div>
    </article>
  );
}
