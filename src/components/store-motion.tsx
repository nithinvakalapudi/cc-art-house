'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Progressive enhancement: content stays visible if scripts or observers fail. */
export default function StoreMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches || !('IntersectionObserver' in window)) return;
    const animations = new Set<Animation>();
    const seen = new WeakSet<Element>();
    const selector = '.craft-centered-heading, .craft-section-heading, .flow-product-card, .home-gallery-card, .craft-category, .craft-promise-grid > div, .craft-story-inner > div, .craft-custom-copy, .home-faq-inner, .craft-last-cta, .checkout-success, .panel, .studio-contact-card';
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const element = entry.target as HTMLElement;
        const animation = element.animate([
          { opacity: .85, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 250, easing: 'ease-out' });
        animations.add(animation);
        animation.onfinish = () => animations.delete(animation);
      });
    }, { threshold: .12 });
    const scan = () => document.querySelectorAll(selector).forEach(element => {
      if (!seen.has(element)) { seen.add(element); observer.observe(element); }
    });
    scan();
    const mutations = new MutationObserver(scan);
    const main = document.getElementById('main-content');
    if (main) mutations.observe(main, { childList: true, subtree: true });
    const stop = () => { observer.disconnect(); mutations.disconnect(); animations.forEach(animation => animation.cancel()); };
    const onPreference = () => { if (preference.matches) stop(); };
    preference.addEventListener('change', onPreference);
    return () => { stop(); preference.removeEventListener('change', onPreference); };
  }, [pathname]);
  return null;
}
