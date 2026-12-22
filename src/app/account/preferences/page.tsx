import GiftDatePreferences from '@/components/gift-date-preferences';
import CartReminderSettings from '@/components/cart-reminder-settings';
import {redirect} from 'next/navigation';import {serverDb} from '@/lib/supabase-server';import NotificationPreferences from './preferences-form';
export default async function Preferences(){const db=await serverDb();if(!db)redirect('/account');const{data:user}=await db.auth.getUser();if(!user.user)redirect('/account');const{data:settings}=await db.from('notification_preferences').select('*').eq('user_id',user.user.id).maybeSingle();const {data:dates}=await db.from('customer_gift_dates').select('*').eq('user_id',user.user.id).maybeSingle();return <><div className="page-header"><div className="eyebrow">STAY IN THE LOOP</div><h1>Update preferences</h1><p>Choose how the studio keeps you informed.</p></div><div className="content account-content"><NotificationPreferences userId={user.user.id} initial={settings}/><CartReminderSettings/><GiftDatePreferences userId={user.user.id} initial={dates}/></div></>}


