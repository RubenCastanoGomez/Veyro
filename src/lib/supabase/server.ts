import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { type NextRequest, type NextResponse } from "next/server";

import { getPublicEnv } from "@/config/env";
import type { Database } from "@/types/database";

type CookieToSet = {
  name: string;
  options: CookieOptions;
  value: string;
};

export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Components cannot set cookies. Middleware refreshes them.
          }
        }
      }
    }
  );
}

export function createSupabaseRouteHandlerClient(request: NextRequest) {
  const env = getPublicEnv();
  const cookiesToSet: CookieToSet[] = [];

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(nextCookiesToSet) {
          cookiesToSet.splice(0, cookiesToSet.length, ...nextCookiesToSet);
          nextCookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
        }
      }
    }
  );

  return {
    applyCookies(response: NextResponse) {
      cookiesToSet.forEach(({ name, options, value }) => {
        response.cookies.set(name, value, options);
      });

      return response;
    },
    pendingCookieNames() {
      return cookiesToSet.map(({ name }) => name);
    },
    supabase
  };
}
