import Link from "next/link";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function NotFound() {
  return (
    <div className="page flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <div className="tnum text-7xl font-semibold tracking-tighter text-brand sm:text-8xl">404</div>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-fg">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-[15px] leading-6 text-muted">
        The link may be old, or the page may have moved. Your groups and expenses are safe.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/groups" className={buttonClasses("primary", "lg")}>
          Go to your groups
        </Link>
        <Link href="/" className={buttonClasses("secondary", "lg")}>
          Home page
        </Link>
      </div>
    </div>
  );
}
