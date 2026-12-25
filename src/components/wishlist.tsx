'use client';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
const key='art-house-wishlist';
const subscribe=(listener:()=>void)=>{window.addEventListener('storage',listener);window.addEventListener('wishlist-change',listener);return()=>{window.removeEventListener('storage',listener);window.removeEventListener('wishlist-change',listener);};};
const snapshot=()=>{try{return localStorage.getItem(key)||'[]';}catch{return '[]';}};
export function useWishlist(){const raw=useSyncExternalStore(subscribe,snapshot,()=> '[]');let ids:string[]=[];try{const value=JSON.parse(raw);if(Array.isArray(value))ids=value.filter((id)=>typeof id==='string');}catch{}return ids;}
export function WishlistLink() {
  const count = useWishlist().length;
  return <Link href="/wishlist" className="icon-control mobile-wishlist-button wishlist-count-link" aria-label={count ? `Wishlist, ${count} saved` : 'Wishlist'}>
    <Heart size={19}/>{count > 0 && <span aria-hidden="true">{count}</span>}
  </Link>;
}
export function WishlistButton({id,compact=false}:{id:string;compact?:boolean}){const ids=useWishlist();const saved=ids.includes(id);const [error,setError]=useState('');return <><button type="button" className={compact?"button wishlist-button wishlist-icon-button":"button wishlist-button"} aria-label={saved?"Remove from wishlist":"Add to wishlist"} aria-pressed={saved} onClick={()=>{try{localStorage.setItem(key,JSON.stringify(saved?ids.filter(value=>value!==id):[...ids,id]));window.dispatchEvent(new Event('wishlist-change'));setError('');}catch{setError('Your browser could not save this favourite.');}}}><Heart size={17} fill={saved?'currentColor':'none'}/>{!compact&&(saved?'Saved to wishlist':'Save to wishlist')}</button>{error&&<p role="alert">{error}</p>}</>;}
