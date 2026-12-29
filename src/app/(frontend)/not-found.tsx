import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080807] text-[#e8e4da]">
      <h1 className="mb-3 text-5xl font-semibold">404</h1>
      <p className="mb-6 text-[#9a9488]">Oops! Page not found.</p>
      <Link
        href="/"
        className="border border-[#9a8a5e] px-5 py-2 text-sm text-[#e8e4da] hover:bg-[#9a8a5e]/10"
      >
        Return to Home
      </Link>
    </div>
  );
}

