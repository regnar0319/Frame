import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthSplitLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-card lg:grid lg:grid-cols-2">
      <aside className="relative hidden min-h-screen flex-col bg-feature-gradient text-accent-foreground lg:flex">
        <div className="relative h-[65vh] shrink-0">
          <Image
            src="/images/login-bg.jpg"
            alt="Black-and-white view of a film crew working on a set"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover grayscale"
          />
          <p className="absolute left-8 top-8 z-10 font-bold tracking-widest">
            CINEFILE
          </p>
        </div>

        <section className="flex flex-1 flex-col justify-between px-10 py-8 xl:px-14">
          <div>
            <h1 className="max-w-xl text-h1 font-semibold uppercase leading-tight">
              Behind every frame, an entire industry.
            </h1>
            <p className="mt-4 max-w-md text-body">
              The professional network for every craft that brings a story to
              life.
            </p>
          </div>
          <p className="text-eyebrow uppercase">
            Made for India. Open to possibility.
          </p>
        </section>
      </aside>

      <main className="flex min-h-screen flex-col bg-card px-6 py-8 sm:px-10 lg:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          <p className="mb-10 font-bold tracking-widest text-ink lg:hidden">
            CINEFILE
          </p>
          {children}
        </div>
        <p className="mx-auto mt-8 w-full max-w-sm text-meta text-muted">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </main>
    </div>
  );
}
