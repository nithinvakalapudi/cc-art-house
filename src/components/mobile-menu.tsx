'use client';

import { paintingCategories, storefrontCategories } from '@/lib/custom-gift-types';
import Link from 'next/link';
import {LanguagePicker,useTranslation} from './language-provider';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useRef, useState } from 'react';

export default function MobileMenu({ brand, links }: { brand: string; links: string[][] }) {
  const pathname = usePathname(); const t=useTranslation();
  const [menu, setMenu] = useState(false);
  const menuDialog = useRef<HTMLDialogElement>(null);

  return <>
      <button type="button" className="icon-control mobile-menu-button" onClick={() => {
        menuDialog.current?.showModal();
        setMenu(true);
      }} aria-label="Open menu" aria-expanded={menu} aria-controls="mobile-navigation"><Menu size={22} /></button>
    <dialog id="mobile-navigation" ref={menuDialog} className="mobile-nav-dialog" aria-label="Mobile navigation"
      onClose={() => setMenu(false)} onClick={event => {
        if (event.target === event.currentTarget) menuDialog.current?.close();
      }}>
      <div className="mobile-nav-sheet">
        <div className="mobile-nav-heading">
          <strong>{brand}.</strong>
          <button type="button" onClick={() => menuDialog.current?.close()} aria-label="Close menu"><X /></button>
        </div>
        <LanguagePicker/><div className="mobile-nav-shortcuts">
          <Link href="/cart" onClick={() => menuDialog.current?.close()}><ShoppingBag size={18} /> {t('Cart')}</Link>
          <Link href="/account" onClick={() => menuDialog.current?.close()}><UserRound size={18} /> {t('Account')}</Link>
        </div>
        <h2 className="mobile-menu-section-title">{t('Paintings')}</h2>
        <nav className="mobile-nav-links" aria-label="Paintings">
          {paintingCategories.map(({ slug, label, href }) => <Link key={slug} href={href} onClick={() => menuDialog.current?.close()}>
            <span>{t(label)}</span><ArrowRight size={16} aria-hidden="true" />
          </Link>)}
        </nav>
        <h2 className="mobile-menu-section-title">{t('Custom gifts')}</h2>
        <nav className="mobile-nav-links" aria-label="Custom gifts">
          {storefrontCategories.slice(paintingCategories.length).map(({slug, label, href}) => <Link key={slug} href={href} onClick={() => menuDialog.current?.close()}>
            <span>{t(label)}</span><ArrowRight size={16} aria-hidden="true" />
          </Link>)}
        </nav>
        <h2 className="mobile-menu-section-title">{t('Explore')}</h2>
        <nav className="mobile-nav-links" aria-label="Browse the store">
          {links.filter(([, href]) => href !== '/custom-art').map(([label, href]) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}
              onClick={() => menuDialog.current?.close()}>
              <span>{t(label)}</span><ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </div>
    </dialog>
  </>;
}

