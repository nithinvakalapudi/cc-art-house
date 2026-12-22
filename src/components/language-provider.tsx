'use client';
import {createContext,useContext,useState,useEffect} from 'react';
import {translate,type Language} from '@/lib/language';
const Context=createContext<{language:Language;setLanguage:(value:Language)=>void}>({language:'en',setLanguage:()=>{}});
export function LanguageProvider({children}:{children:React.ReactNode}){
 const [language,setLanguage]=useState<Language>('en');
 useEffect(()=>{const saved=localStorage.getItem('cc-language');if(saved==='te'||saved==='hi')queueMicrotask(()=>setLanguage(saved));},[]);
 useEffect(()=>{document.documentElement.lang=language;},[language]);
 return <Context.Provider value={{language,setLanguage:value=>{setLanguage(value);localStorage.setItem('cc-language',value);}}}>{children}</Context.Provider>;
}
export function useTranslation(){const {language}=useContext(Context);return (text:string)=>translate(text,language);}
export function LocalText({children}:{children:string}){return <>{useTranslation()(children)}</>;}
export function LanguagePicker(){const {language,setLanguage}=useContext(Context);return <label className="language-picker">Language / భాష / भाषा <select aria-label="Language" value={language} onChange={event=>setLanguage(event.target.value as Language)}><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select></label>}

