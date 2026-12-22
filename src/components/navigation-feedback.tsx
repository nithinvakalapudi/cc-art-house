'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import StorefrontLoading from './storefront-loading';

const messages: Record<string, string> = {
  '/shop': 'Curating your collection…',
  '/gallery': 'Preparing your gallery…',
  '/wishlist': 'Gathering your favourites…',
  '/custom-art': 'Bringing your vision to life…',
  '/checkout': 'Preparing your order…',
  '/cart/checkout': 'Preparing your order…',
};

function PendingNavigation() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    let delay: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;

    function reset() {
      clearTimeout(delay);
      clearTimeout(expiry);
      setMessage('');
    }

    function handleClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;

      reset();
      const artwork = /^\/(shop|product)\/[^/]+/.test(url.pathname);
      const pendingMessage = artwork ? 'Unveiling the masterpiece…' : messages[url.pathname] || 'Loading CC Art Works…';
      delay = setTimeout(() => setMessage(pendingMessage), 300);
      expiry = setTimeout(reset, 15000);
    }

    document.addEventListener('click', handleClick);
    window.addEventListener('popstate', reset);
    return () => {
      clearTimeout(delay);
      clearTimeout(expiry);
      document.removeEventListener('click', handleClick);
      window.removeEventListener('popstate', reset);
    };
  }, []);

  return message ? <div className="pending-page-navigation">
    <StorefrontLoading message={message} />
  </div> : null;
}

export default function NavigationFeedback() {
  return <PendingNavigation key={usePathname()} />;
}
