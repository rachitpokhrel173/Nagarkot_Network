import { Code2, ExternalLink } from "lucide-react";

const SITE_URL = "https://www.rachitpokhrel.com.np/";

/** "Designed & developed by" credit with a small profile card on hover, keyboard focus or tap. */
export function DeveloperCredit() {
  return (
    <span className="group relative inline-flex items-center gap-1">
      Designed &amp; developed by
      <button type="button" aria-describedby="dev-card" className="font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-brand focus:decoration-brand">
        Rachit Pokhrel
      </button>

      {/* the card; pb keeps it open while the pointer moves onto it */}
      <span
        id="dev-card"
        role="tooltip"
        className="invisible absolute bottom-full right-0 z-30 pb-3 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 sm:left-1/2 sm:right-auto sm:-translate-x-1/2"
      >
        <span className="relative block w-72 translate-y-1 rounded-2xl bg-white p-5 text-left text-ink shadow-2xl ring-1 ring-black/5 transition-transform duration-200 group-focus-within:translate-y-0 group-hover:translate-y-0">
          <span className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-navy to-navy-deep text-lg font-bold text-white">RP</span>
            <span>
              <span className="block text-lg font-bold leading-tight">Rachit Pokhrel</span>
              <span className="mt-0.5 flex items-center gap-1 text-sm text-muted"><Code2 className="h-4 w-4" aria-hidden /> Web Developer</span>
            </span>
          </span>
          <span className="mt-3 block text-sm leading-relaxed text-body">Designed and developed this website for Nagarkot Network.</span>
          <a href={SITE_URL} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-navy underline underline-offset-4 hover:text-brand">
            View Website <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
          {/* pointer */}
          <span aria-hidden className="absolute -bottom-2 right-10 h-4 w-4 rotate-45 bg-white sm:left-1/2 sm:right-auto sm:-ml-2" />
        </span>
      </span>
    </span>
  );
}
