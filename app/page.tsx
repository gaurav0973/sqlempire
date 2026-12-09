import Link from "next/link";
export default function Home() {
  return <div className="p-8"><Link href="/level/0">Level 0</Link> · <Link href="/level/1">Level 1</Link></div>;
}
