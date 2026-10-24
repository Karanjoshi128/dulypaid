import Link from "next/link";

export default function Home() {
  return (
    <main className="p-10">
      <Link href="/login">Sign in</Link>
    </main>
  );
}
