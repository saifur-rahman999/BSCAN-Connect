import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-20 sm:px-6 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        404 — Page not found
      </p>
      <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        We could not find that page.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        The address may be incorrect, or this part of B-SCAN Connect may not be available yet.
      </p>
      <div className="mt-8">
        <ButtonLink href="/">Return to the home page</ButtonLink>
      </div>
    </div>
  );
}
