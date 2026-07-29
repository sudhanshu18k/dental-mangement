import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api(.*)',
  '/book(.*)',
  '/offline.html',
]);

export default clerkMiddleware(async (auth, request) => {
  try {
    if (!isPublicRoute(request)) {
      await auth.protect();
    }
  } catch (err: any) {
    // Re-throw Next.js internal redirect signals so Clerk auth redirects work normally
    if (
      err?.digest?.includes('NEXT_HTTP_ERROR_FALLBACK') ||
      err?.message?.includes('NEXT_HTTP_ERROR_FALLBACK') ||
      err?.digest?.includes('NEXT_REDIRECT')
    ) {
      throw err;
    }
    console.warn('Middleware authentication network check bypassed (offline):', err);
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
