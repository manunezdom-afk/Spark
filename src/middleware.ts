import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

const PUBLIC_PATHS = new Set(["/", "/login", "/auth/callback"]);

/** Recuerda que esta persona ya pasó por la bienvenida: ahorra una consulta por página. */
const WELCOMED_COOKIE = "spark_welcomed";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Sin credenciales no hay cuentas: la portada explica cómo configurarlas.
  if (!supabaseUrl || !supabaseKey) {
    return pathname === "/" ? NextResponse.next() : NextResponse.redirect(new URL("/", request.url));
  }

  const response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: CookieToSet[]) => {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  /** Si la sesión se renovó en esta petición, la redirección también la lleva. */
  const redirect = (path: string) => {
    const target = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
    return target;
  };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (PUBLIC_PATHS.has(pathname)) {
    // Un invitado sí puede abrir el acceso: ahí guarda su progreso.
    const inside = pathname === "/" ? Boolean(user) : Boolean(user && !user.is_anonymous);
    return inside && pathname !== "/auth/callback" ? redirect("/dashboard") : response;
  }

  if (!user) return redirect("/login");

  if (pathname !== "/onboarding" && request.cookies.get(WELCOMED_COOKIE)?.value !== user.id) {
    const { data: profile, error } = await supabase
      .from("spark_user_context")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    // Si la consulta falla no se manda a nadie de vuelta a la bienvenida.
    if (!profile && !error) return redirect("/onboarding");
    if (profile) {
      response.cookies.set(WELCOMED_COOKIE, user.id, {
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
        sameSite: "lax",
      });
    }
  }

  return response;
}

export const config = {
  // Ni la API (revisa la sesión por su cuenta) ni los archivos: el service
  // worker, el manifiesto y los íconos no pueden redirigir a la entrada. La
  // pantalla de «sin conexión» se guarda con ellos.
  matcher: ["/((?!api/|_next/|~offline|.*\\..*).*)"],
};
