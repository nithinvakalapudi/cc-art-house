import "@fontsource-variable/dm-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
import {LanguageProvider,LocalText} from '@/components/language-provider';
import NavigationFeedback from '@/components/navigation-feedback';
import MobileMenu from '@/components/mobile-menu';
import type { Metadata } from "next";
import Link from "next/link";
import CustomerAccountLink from "@/components/customer-account-link";
import { ArrowUpRight } from "lucide-react";
import StorefrontFooter from "@/components/storefront-footer";
import RecoveryRedirect from "@/components/recovery-redirect";
import StoreMotion from "@/components/store-motion";
import SiteControls from "@/components/site-controls";
import { CartCount, CartProvider } from "@/components/cart-store";
import MobileCommerceDock from "@/components/mobile-commerce-dock";
import { getSiteSettings, settingOn } from "@/lib/site-settings";
import { siteUrl } from "@/lib/search-metadata";
import "./globals.css";
import "./editorial.css";
import "./premium.css";
import "./enhancements.css";
import "./atelier.css";
import "./mobile-premium.css";
import "./motion-premium.css";
import "./performance.css";
import "./admin.css";
import "./audit-fixes.css";
import "./studio-ui.css";
import "./storefront-luxury.css";
import "./mobile-boutique.css";
import "./mobile-shop.css";
import "./cart-boutique.css";
import "./botanical-dark.css";
import "./storefront-refinements.css";
import Lotus from "@/components/brand-lotus";
import "./storefront-footer.css";
import "./storefront-colours.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    metadataBase: new URL(siteUrl),
    title: settings.seo_title,
    description: settings.seo_description,
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSiteSettings();
  const mobileLinks=[[settings.home_label,'/'],[settings.nav_shop_label,'/shop'],...(settingOn(settings.show_gallery)?[[settings.nav_gallery_label,'/gallery']]:[]),...(settingOn(settings.show_style_finder)?[[settings.nav_style_label,'/style-finder']]:[]),[settings.nav_custom_label,'/custom-art'],...(settingOn(settings.show_about)?[[settings.nav_about_label,'/about']]:[]),...(settingOn(settings.show_contact)?[[settings.nav_contact_label,'/contact']]:[]),['Wishlist','/wishlist']];
  return (
    <html suppressHydrationWarning lang="en" data-brick-appearance="light" data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(() => {
          // Remove only the extra whitespace preceding Netlify's injected hosting comment before React hydrates.
          const charset = document.head.querySelector('meta[charset]');
          const gap = charset?.nextSibling;
          if (gap?.nodeType === 3 && !gap.textContent.trim() && gap.nextSibling?.nodeType === 8 && gap.nextSibling.textContent.includes('This site is hosted on Netlify')) gap.remove();
          let saved;
          try { saved = localStorage.getItem('art-house-theme'); } catch {}
          const dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        })();` }} />
        <link rel="preload" as="image" href="/cc-loading-emblem.webp" media="(prefers-reduced-motion: no-preference)" />
        <link rel="preload" as="image" href="/cc-loading-emblem-static.webp" media="(prefers-reduced-motion: reduce)" />
      </head>
      <body>
        <LanguageProvider><CartProvider>
        <RecoveryRedirect />
        <NavigationFeedback />
        <StoreMotion />
        <a className="skip-link" href="#main-content">Skip to content</a>
        <div className="craft-topline" /><div className="craft-pink-ribbon">{settings.announcement_text === "HANDMADE PAINTINGS ✦ PERSONAL ART ✦ MEANINGFUL GIFTS" ? "Handmade Paintings | Custom Artwork | Personalized Gifts | 3D Art Gallery" : settings.announcement_text}</div>
        <header className="craft-header">
          <div className="craft-header-inner">
            <div className="craft-brand-block">
              <MobileMenu brand={settings.site_name} links={mobileLinks} />
              <div className="craft-brand-copy">
                <Link className="craft-brand" href="/"><Lotus className="brand-lotus" seal/><span className="craft-brand-name">{settings.site_name}</span></Link>
                <p className="craft-tagline">{settings.site_tagline}</p>
              </div>
            </div>
            <div className="craft-header-right">
              <nav className="craft-nav" aria-label="Main navigation">
                <Link href="/"><LocalText>{settings.home_label}</LocalText></Link>
                <Link href="/shop"><LocalText>{settings.nav_shop_label}</LocalText></Link>
                {settingOn(settings.show_gallery)&&<Link href="/gallery"><LocalText>{settings.nav_gallery_label}</LocalText></Link>}
                {settingOn(settings.show_style_finder)&&<Link href="/style-finder"><LocalText>{settings.nav_style_label}</LocalText></Link>}
                <Link href="/custom-art"><LocalText>{settings.nav_custom_label}</LocalText></Link>
                {settingOn(settings.show_about)&&<Link href="/about"><LocalText>{settings.nav_about_label}</LocalText></Link>}
                {settingOn(settings.show_contact)&&<Link href="/contact"><LocalText>{settings.nav_contact_label}</LocalText></Link>}
              </nav>
              <div className="craft-header-icons">
                <SiteControls showContact={settingOn(settings.show_contact)} />
                <CustomerAccountLink />
                <CartCount />
              </div>
            </div>
          </div>
        </header>
        <div className="craft-contact-strip"><span>{settings.contact_strip_text}</span>{settingOn(settings.show_contact)&&<Link href="/contact">Get in touch <ArrowUpRight size={15} /></Link>}</div>
        <main id="main-content" tabIndex={-1}>{children}</main>
        <MobileCommerceDock />
        <StorefrontFooter settings={settings}/>
        </CartProvider></LanguageProvider>
      </body>
    </html>
  );
}


