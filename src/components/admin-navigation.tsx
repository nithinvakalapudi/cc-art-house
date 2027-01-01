'use client';

import { useState, useRef } from 'react';
import { Search, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BadgePercent,
  Boxes,
  ClipboardList,
  ContactRound,
  FileCheck2,
  Image,
  LayoutDashboard,
  Mail,
  ScrollText,
  Settings2,
  ShieldCheck,
  Truck,
  WandSparkles,
} from 'lucide-react';

const primaryItems = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/needs-attention', label: 'Needs attention', icon: FileCheck2 },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { href: '/admin/operations', label: 'Store operations', icon: FileCheck2 },
  { href: '/admin/products', label: 'Catalogue', icon: Image },
  { href: '/admin/custom-orders', label: 'Custom requests', icon: WandSparkles },
  { href: '/admin/messages', label: 'Messages', icon: Mail },
];

const storeItems = [
  { href: '/admin/studio-planning', label: 'Studio planning', icon: BarChart3 },
  { href: '/admin/analytics', label: 'Sales overview', icon: BarChart3 },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { href: '/admin/gift-cards', label: 'Digital gifts', icon: BadgePercent },
  { href: '/admin/wallet', label: 'CC Art Wallet', icon: FileCheck2 },
  { href: '/admin/promotions', label: 'Promotions', icon: BadgePercent },
  { href: '/admin/insights', label: 'Store insights', icon: FileCheck2 },
  { href: '/admin/customer-activity', label: 'Customer activity', icon: ContactRound },
  { href: '/admin/customers', label: 'Users & customers', icon: ContactRound },
  { href: '/admin/activity', label: 'Activity log', icon: ScrollText },
  { href: '/admin/catalogue-checks', label: 'Catalogue checks', icon: FileCheck2 },
  { href: '/admin/settings', label: 'Store settings', icon: Settings2 },
  { href: '/admin/pricing', label: 'Custom art pricing', icon: BarChart3 },
  { href: '/admin/delivery', label: 'Delivery pricing', icon: Truck },
];

export default function AdminNavigation({ role }: { role: 'owner' | 'admin' | 'viewer' }) {
  const pathname = usePathname();
  const items = [...primaryItems, ...storeItems, ...(role === 'owner' ? [{ href: '/admin/team', label: 'Admin team', icon: ShieldCheck }] : [])];

  const link = (item: (typeof items)[number], compact = false) => {
    const active = item.href === '/admin' ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return (
      <Link
        key={item.href} prefetch={false} onClick={()=>{menu.current?.close();setQuery('')}}
        href={item.href}
        className={`admin-nav-link${active ? ' is-active' : ''}${compact ? ' is-compact' : ''}`}
        aria-current={active ? 'page' : undefined}
        title={compact ? item.label : undefined}
      >
        <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
        <span>{item.label}</span>
      </Link>
    );
  };

  const [query,setQuery] = useState('');
  const menu = useRef<HTMLDialogElement>(null);
  const groups = [
    ['Daily work','', 'needs-attention','orders','custom-orders','messages','operations'],
    ['Catalogue','products','inventory','catalogue-checks','pricing'],
    ['Customers & sales','customers','customer-activity','promotions','gift-cards','wallet'],
    ['Reports','analytics','insights','studio-planning','activity'],
    ['Management','delivery','settings','team']
  ];
  const matches = items.filter(i=>(i.label+' '+i.href.split('/').pop()).toLowerCase().includes(query.trim().toLowerCase()));
  const sections = <>
    <label className="studio-find"><Search size={17} aria-hidden/><input type="search" placeholder="Find a section" aria-label="Find a section" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {groups.map(([name,...routes])=>{
      const entries=routes.flatMap(route=>matches.filter(i=>i.href===(route?'/admin/'+route:'/admin')));
      return entries.length ? <div className="studio-links" key={name}><span className="admin-nav-heading">{name}</span>{entries.map(item=>link(item))}</div>:null;
    })}
    {!matches.length && <p role="status">No matching sections</p>}
  </>;
  return <>
    <nav className="admin-desktop-nav" aria-label="Admin sections">{sections}</nav>
    <nav className="admin-mobile-nav" aria-label="Quick links">
      {['/admin','/admin/orders','/admin/products'].map(url=>link(items.find(i=>i.href===url)!,true))}
      <button className="studio-browse" type="button" aria-haspopup="dialog" onClick={()=>{setQuery('');menu.current?.showModal()}}><Menu size={18}/>Menu</button>
    </nav>
    <dialog ref={menu} className="studio-directory" aria-label="Studio menu" onClose={()=>setQuery('')}>
      <div><strong>Studio menu</strong><button type="button" onClick={()=>menu.current?.close()} aria-label="Close menu"><X size={20}/></button></div>
      <nav aria-label="All sections">{sections}</nav>
    </dialog>

  </>;
}
