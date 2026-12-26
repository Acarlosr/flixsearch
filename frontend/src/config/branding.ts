export const BRANDING = {
  name: 'FlixSearch',
  tagline: 'Busca unificada de torrents',
  logo: '/assets/flixsearch-logo.svg',
  primaryColor: '#10b981',
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) || '',
  auth0: {
    domain: (import.meta.env.VITE_AUTH0_DOMAIN as string | undefined) || '',
    clientId: (import.meta.env.VITE_AUTH0_CLIENT_ID as string | undefined) || '',
    audience: (import.meta.env.VITE_AUTH0_AUDIENCE as string | undefined) || '',
  },
} as const;

export const isAuth0Enabled = Boolean(
  BRANDING.auth0.domain &&
    BRANDING.auth0.clientId &&
    !BRANDING.auth0.domain.includes('seu-tenant'),
);
