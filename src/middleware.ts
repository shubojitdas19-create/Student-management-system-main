import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/auth-crypto";

function resolveSafeAdminRedirect(request: NextRequest): string {
  const rawLastPath = request.cookies.get("sa_last_admin_path")?.value;
  let decodedLastPath = "";
  if (rawLastPath) {
    try {
      decodedLastPath = decodeURIComponent(rawLastPath);
    } catch {
      decodedLastPath = rawLastPath;
    }
  }
  return decodedLastPath &&
    decodedLastPath.startsWith("/admin") &&
    !decodedLastPath.startsWith("//")
    ? decodedLastPath
    : "/admin";
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rawSession = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawSession);

  // Redirect already-authenticated sessions out of auth screens into their portal
  if (pathname === "/login" || pathname === "/signup") {
    if (session) {
      const url = request.nextUrl.clone();
      url.search = "";
      if (session.role === "student") {
        url.pathname = "/student/dashboard";
      } else if (session.staff_id) {
        url.pathname = "/staff/dashboard";
      } else {
        url.pathname = resolveSafeAdminRedirect(request);
      }
      return NextResponse.redirect(url);
    }
  }

  // Protect all /admin/* UI routes on the server before rendering
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(`${pathname}${search || ""}`)}`;
      return NextResponse.redirect(url);
    }
    if (session.role === "student") {
      const url = request.nextUrl.clone();
      url.pathname = "/student/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (session.staff_id) {
      const url = request.nextUrl.clone();
      url.pathname = "/staff/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // Protect all /api/admin/* endpoints at the edge as well
  if (pathname.startsWith("/api/admin")) {
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      );
    }
    if (session.role === "student" || session.staff_id) {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      );
    }
  }

  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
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
