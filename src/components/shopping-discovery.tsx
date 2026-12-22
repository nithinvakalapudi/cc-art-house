import {LocalText} from './language-provider';
import Link from 'next/link';
import { ArrowRight, Gift, Wallet } from 'lucide-react';
import { budgets, occasions, recipients } from '@/lib/shopping-discovery';

export function WelcomeWallet() {
  return <aside className="discovery-welcome"><Wallet aria-hidden="true"/><div><strong>Start with ₹250 welcome credit</strong><p>Eligible new customers can use their CC Art Wallet at checkout.</p></div><Link href="/account/wallet">Explore your wallet <ArrowRight size={16}/></Link></aside>;
}

export function ShoppingDiscovery() {
  return <section className="shopping-discovery" aria-label="Find a gift">
    <div><h2><LocalText>Find a gift for every moment</LocalText></h2><Link href="/gift-finder"><LocalText>Get personalized recommendations</LocalText></Link><div className="discovery-links">{occasions.map(item => <Link href={'/shop?occasion=' + item.slug + '&available=1'} key={item.slug}><LocalText>{item.label}</LocalText></Link>)}</div></div>
    <div><h2><LocalText>Shop by budget</LocalText></h2><div className="discovery-links">{budgets.map(amount => <Link href={'/shop?budget=' + amount + '&available=1'} key={amount}>Under ₹{amount.toLocaleString('en-IN')}</Link>)}</div></div>
    <div><h2><LocalText>Shop by recipient</LocalText></h2><div className="discovery-links">{recipients.map(item=><Link href={'/shop?recipient='+item.slug+'&available=1'} key={item.slug}><LocalText>{item.label}</LocalText></Link>)}</div></div><div className="discovery-bundle"><Gift aria-hidden="true"/><div><h2><LocalText>Make your own gift set</LocalText></h2><p>Mix handmade gifts and paintings in one cart.</p></div><Link href="/shop?available=1">Choose gifts <ArrowRight size={16}/></Link></div>
  </section>;
}



