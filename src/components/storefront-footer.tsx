import Link from 'next/link';
import { Camera, Headset, Heart, Leaf, Mail, MessageCircle, Plus, ShieldCheck, Truck, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import AuthLinks from './auth-links';
import BotanicalLeafDecoration from './botanical-leaf-decoration';
import { LanguagePicker, LocalText } from './language-provider';
import { CookieSettingsButton } from './site-controls';
import { settingOn } from '@/lib/site-settings';

function Lotus({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 80 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
    <path d="M40 42C23 31 26 15 40 3c14 12 17 28 0 39Zm0 0C23 40 14 31 13 20c12 2 21 9 27 22Zm0 0c17-2 26-11 27-22-12 2-21 9-27 22Zm0 0C23 48 11 42 3 34c14-5 27 0 37 8Zm0 0c17 6 29 0 37-8-14-5-27 0-37 8Z"/>
  </svg>;
}

function FooterGroup({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <details className="boutique-footer-group">
    <summary>{icon}<span>{title}</span><Plus className="boutique-footer-toggle" size={20} aria-hidden="true"/></summary>
    <div className="boutique-footer-links">{children}</div>
  </details>;
}

export default function StorefrontFooter({ settings }: { settings: Record<string, string> }) {
  const whatsapp = settings.whatsapp_number.replace(/\D/g, '');
  const customLinks = [1, 2, 3].map(index => ({
    label: settings[`footer_link_${index}_label`],
    href: settings[`footer_link_${index}_url`],
  })).filter(({ label, href }) => label && href);

  return <footer className="craft-footer boutique-footer">
    <BotanicalLeafDecoration className="boutique-footer-sprig sprig-upper-left"/>
    <BotanicalLeafDecoration className="boutique-footer-sprig sprig-upper-right"/>
    <BotanicalLeafDecoration className="boutique-footer-sprig sprig-lower-left"/>
    <BotanicalLeafDecoration className="boutique-footer-sprig sprig-lower-right"/>
    <div className="boutique-footer-inner">
      <div className="boutique-footer-brand">
        <Link href="/"><Lotus className="boutique-footer-lotus"/><span>{settings.site_name}.</span></Link>
        <p>{settings.site_tagline}</p>
        <div className="boutique-footer-rule" aria-hidden="true"><Lotus/></div>
        <div className="boutique-footer-social">
          {settings.instagram_url && <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="CC Art Works on Instagram"><Camera size={22}/></a>}
          {(whatsapp || settingOn(settings.show_contact)) && <a href={whatsapp ? `https://wa.me/${whatsapp}` : '/contact'} target={whatsapp ? '_blank' : undefined} rel={whatsapp ? 'noopener noreferrer' : undefined} aria-label={whatsapp ? 'Message the studio on WhatsApp' : 'Contact the studio'}><MessageCircle size={22}/></a>}
          {settings.contact_email && <a href={`mailto:${settings.contact_email}`} aria-label="Email the studio"><Mail size={22}/></a>}
        </div>
      </div>
      <nav aria-label="Footer navigation">
        <FooterGroup title={settings.footer_explore_title} icon={<Leaf aria-hidden="true"/>}>
          <Link href="/shop"><LocalText>{settings.nav_shop_label}</LocalText></Link>
          {settingOn(settings.show_gallery) && <Link href="/gallery"><LocalText>{settings.nav_gallery_label}</LocalText></Link>}
          <Link href="/custom-art"><LocalText>{settings.nav_custom_label}</LocalText></Link>
          {settingOn(settings.show_about) && <Link href="/about"><LocalText>{settings.nav_about_label}</LocalText></Link>}
        </FooterGroup>
        <FooterGroup title={settings.footer_help_title} icon={<Headset aria-hidden="true"/>}>
          {settingOn(settings.show_contact) && <Link href="/contact"><LocalText>{settings.nav_contact_label}</LocalText></Link>}
          <Link href="/cart">Your cart</Link>
          {customLinks.map(({ label, href }, index) => <Link key={`${href}-${index}`} href={href}>{label}</Link>)}
        </FooterGroup>
        <FooterGroup title={settings.footer_account_title} icon={<UserRound aria-hidden="true"/>}>
          <Link href="/wishlist">Your wishlist</Link><AuthLinks/>
          <Link href="/account/orders">Orders</Link>
          <Link href="/account/wallet">CC Art Wallet</Link>
          <Link href="/account/custom-orders">Custom requests</Link>
          <Link href="/account/collection">My collection</Link>
          <Link href="/account/preferences">Update preferences</Link>
        </FooterGroup>
      </nav>
      <ul className="boutique-footer-trust">
        <li><Leaf aria-hidden="true"/>100% Handmade</li>
        <li><ShieldCheck aria-hidden="true"/>Pay on Delivery</li>
        <li><Truck aria-hidden="true"/>Safe Delivery</li>
      </ul>
      <div className="boutique-footer-legal">
        <p>© {new Date().getFullYear()} {settings.site_name}. {settings.footer_copyright_line}</p>
        <div className="boutique-footer-settings"><Link href="/policies">Store policies</Link><CookieSettingsButton/><LanguagePicker/></div>
        <p className="boutique-footer-signature">Made with love in India <Heart size={16} aria-hidden="true"/></p>
      </div>
    </div>
  </footer>;
}
