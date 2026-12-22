'use client';
import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
type GiftDates = { birthday_month?: number|null; birthday_day?: number|null; anniversary_month?: number|null; anniversary_day?: number|null; opt_in?: boolean };
export default function GiftDatePreferences({userId,initial}:{userId:string;initial:GiftDates|null}) {
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 async function save(event:React.FormEvent<HTMLFormElement>) {
  event.preventDefault();setBusy(true);setMessage('');
  const form=new FormData(event.currentTarget);
  const read=(key:string)=>{const value=String(form.get(key)||'');return value?Number(value):null;};
  const birthday_month=read('birthday_month'),birthday_day=read('birthday_day'),anniversary_month=read('anniversary_month'),anniversary_day=read('anniversary_day');
  function valid(month:number|null,day:number|null){return month===null&&day===null || month!==null&&day!==null&&month>=1&&month<=12&&day>=1&&day<=new Date(2024,month,0).getDate();}
  if(!valid(birthday_month,birthday_day)||!valid(anniversary_month,anniversary_day)){setMessage('Choose a valid day and month for each occasion.');setBusy(false);return;}
  try {
   const db=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
   const {error}=await db.from('customer_gift_dates').upsert({user_id:userId,birthday_month,birthday_day,anniversary_month,anniversary_day,opt_in:form.has('opt_in')});
   setMessage(error?'Could not save gift dates.':'Gift preferences saved.');
  } catch {setMessage('Could not save gift dates.');} finally {setBusy(false);}
 }
 return <form className="panel preference-form" onSubmit={save}><h2>Special occasions</h2><p>Save your birthday or anniversary to receive relevant studio offers if you opt in.</p>{(['birthday','anniversary'] as const).map(event=><fieldset key={event} className="form-grid"><legend>{event==='birthday'?'Birthday':'Anniversary'}</legend><label className="field">Month<select name={event+'_month'} defaultValue={initial?.[event==='birthday'?'birthday_month':'anniversary_month']??''}><option value="">Choose month</option>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{new Intl.DateTimeFormat('en',{month:'long'}).format(new Date(2024,i,1))}</option>)}</select></label><label className="field">Day<input name={event+'_day'} type="number" min="1" max="31" defaultValue={initial?.[event==='birthday'?'birthday_day':'anniversary_day']??''}/></label></fieldset>)}<label><input name="opt_in" type="checkbox" defaultChecked={initial?.opt_in}/> Receive special occasion offers</label><button className="button primary" disabled={busy}>{busy?'Saving…':'Save occasions'}</button>{message&&<p role="status">{message}</p>}</form>;
}

