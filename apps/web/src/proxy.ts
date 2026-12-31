import { NextResponse, type NextRequest } from "next/server";

export function proxy(_request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/login", "/daftar", "/verifikasi", "/lupa-password", "/reset-password", "/dashboard/:path*", "/onboarding/:path*", "/profil/:path*", "/cv/:path*", "/lowongan/:path*", "/sumber/:path*", "/lamaran/:path*", "/preferensi/:path*", "/logs/:path*", "/pengaturan/:path*"],
};
