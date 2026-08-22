import { ButtonLink } from "@/components/ui/button";

export default function Forbidden() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-20 sm:px-6 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-danger">
        403 — Access denied
      </p>
      <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        You do not have permission to view this page.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Your account is signed in, but this area is limited to authorized B-SCAN Connect staff.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/profile">Go to your profile</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Return home
        </ButtonLink>
      </div>
    </div>
  );
}
