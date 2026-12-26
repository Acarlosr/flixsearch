import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Auth0Provider } from '@auth0/auth0-react';
import { BRANDING, isAuth0Enabled } from './config/branding';
import App from './App';
import './index.css';

const rootEl = document.getElementById('root')!;

createRoot(rootEl).render(
  <StrictMode>
    {isAuth0Enabled ? (
      <Auth0Provider
        domain={BRANDING.auth0.domain}
        clientId={BRANDING.auth0.clientId}
        authorizationParams={{
          redirect_uri: `${window.location.origin}/callback`,
          audience: BRANDING.auth0.audience,
        }}
      >
        <App />
      </Auth0Provider>
    ) : (
      <App />
    )}
  </StrictMode>,
);
