import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main id="main" className="grid min-h-screen lg:grid-cols-[1fr_440px]">
      {/* The product's own artefact: a page on the desk. */}
      <section aria-hidden className="relative hidden overflow-hidden bg-desk lg:block">
        <div className="sheet absolute left-[12%] top-[14%] w-[min(560px,70%)] px-14 py-12">
          <p className="font-serif text-[28px] font-semibold leading-tight text-ink">Q3 launch plan</p>
          <p className="mt-4 font-serif text-[16px] leading-relaxed text-ink-soft">
            We ship the editor to the support team first. Their feedback decides what goes into the
            <mark className="bg-hl px-0.5 text-ink"> October release</mark>, so keep this doc current.
          </p>
          <ul className="mt-4 space-y-1.5 font-serif text-[16px] text-ink-soft">
            <li className="flex gap-2"><span className="mt-[7px] h-3.5 w-3.5 shrink-0 rounded-sm bg-accent" />Owner signs off on scope</li>
            <li className="flex gap-2"><span className="mt-[7px] h-3.5 w-3.5 shrink-0 rounded-sm border border-ink-faint" />Bob drafts the rollout email</li>
            <li className="flex gap-2"><span className="mt-[7px] h-3.5 w-3.5 shrink-0 rounded-sm border border-ink-faint" />Carol reviews before Friday</li>
          </ul>
          <div className="mt-8 h-2 w-3/4 rounded-full bg-desk" />
          <div className="mt-3 h-2 w-2/3 rounded-full bg-desk" />
        </div>
        <div className="absolute bottom-[14%] left-[12%] flex items-center gap-3 text-[13px] text-ink-soft">
          <span className="flex -space-x-2">
            <span className="h-7 w-7 rounded-full border-2 border-desk bg-[#3b5bab]" />
            <span className="h-7 w-7 rounded-full border-2 border-desk bg-[#9a4f1c]" />
          </span>
          Bob and Carol are reading along
        </div>
      </section>

      <section className="flex flex-col justify-center bg-paper px-8 py-12 sm:px-12">
        <Logo />
        <h1 className="mt-10 font-serif text-[30px] font-semibold leading-tight text-ink">Sign in to your team&apos;s documents</h1>
        <p className="mt-2 text-[14px] text-ink-soft">This is a demo workspace. Pick one of the people below to sign in as them.</p>
        <LoginForm next={next?.startsWith("/") ? next : "/"} />
      </section>
    </main>
  );
}
