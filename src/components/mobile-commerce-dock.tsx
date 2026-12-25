'use client';

import Link from 'next/link';
import {useTranslation} from './language-provider';
import { Home, Store, Image, Heart, UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/', label: 'Home', Icon: Home },
  { href: '/shop', label: 'Shop', Icon: Store },
  { href: '/gallery', label: 'Gallery', Icon: Image },
  { href: '/wishlist', label: 'Wishlist', Icon: Heart },
  { href: '/account', label: 'Account', Icon: UserRound },
];

export default function MobileCommerceDock() {
  const pathname = usePathname(); const t=useTranslation();
  if (pathname.startsWith('/admin')) return null;
  return <nav className="mobile-commerce-dock" aria-label="Quick shopping navigation">
    {items.map(({ href, label, Icon }) => {
      const active = pathname === href || pathname.startsWith(`${href}/`);
      const className = active ? 'mobile-dock-active' : undefined;
      return <Link key={href} className={className} href={href} aria-current={active ? 'page' : undefined}><Icon size={19}/><span>{t(label)}</span></Link>;
    })}
  </nav>;
}

