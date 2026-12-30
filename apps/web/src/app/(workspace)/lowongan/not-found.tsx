import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function JobNotFound() {
  return <section className="panel form-section stack"><h1>Lowongan tidak tersedia</h1><Link href="/lowongan" className={buttonVariants({ variant: "outline" })}>Kembali ke Job Inbox</Link></section>;
}
