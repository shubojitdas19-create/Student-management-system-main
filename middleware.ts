
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Keep authenticated users inside their portal across reloads until they sign out
  if (pathname === "/" || pathname === "/login") {
    const rawSession = request.cookies.get("auth_session")?.value;
    if (rawSession) {
      try {
        const parsed = JSON.parse(rawSession) as { role?: string; email?: string };
        if (parsed && (parsed.email || parsed.role)) {
          const url = request.nextUrl.clone();
          if (parsed.role === "student") {
            url.pathname = "/student/dashboard";
          } else {
            const rawLastPath = request.cookies.get("sa_last_admin_path")?.value;
            let decodedLastPath = "";
            if (rawLastPath) {
              try {
                decodedLastPath = decodeURIComponent(rawLastPath);
              } catch {
                decodedLastPath = rawLastPath;
              }
            }
            const safeAdminPath =
              decodedLastPath &&
              decodedLastPath.startsWith("/admin") &&
              !decodedLastPath.startsWith("//")
                ? decodedLastPath
                : "/admin";
            url.pathname = safeAdminPath;
          }
          return NextResponse.redirect(url);
        }
      } catch {
        // Invalid cookie payload; fall through normally
      }
    }
  }

  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("Supabase environment variables are missing.");
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
