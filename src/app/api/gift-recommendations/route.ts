import {readBoundedJson} from '@/lib/request-body';
import {serviceDb} from '@/lib/supabase-service';
import {createHmac} from 'node:crypto';
import {getCatalogue} from '@/lib/data';
import {matchesOccasion,matchesRecipient,budgetLimit} from '@/lib/shopping-discovery';
import {NextResponse} from 'next/server';
import {z} from 'zod';
const schema=z.object({prompt:z.string().trim().min(1).max(300),budget:z.string().max(20).optional(),occasion:z.string().max(30).optional(),recipient:z.string().max(30).optional()});
export async function POST(request:Request){
 const parsed=schema.safeParse(await readBoundedJson(request,4096).catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:'Enter a short gift request.'},{status:400});
 const input=parsed.data;
 const {products,categories,error}=await getCatalogue();
 if(error)return NextResponse.json({error:'Catalogue unavailable. Try again.'},{status:503});
 const limit=budgetLimit(typeof input.budget==='string'?input.budget:undefined);
 const candidates=products.filter(p=>p.available&&p.price>0&&(!limit||p.price<limit)&&matchesOccasion(input.occasion,categories.find(c=>c.id===p.category_id)?.slug)&&matchesRecipient(input.recipient,categories.find(c=>c.id===p.category_id)?.slug)).slice(0,50);
 if(!candidates.length)return NextResponse.json({products:[]});
 const key=process.env.OPENAI_API_KEY;
 const service=serviceDb();
 const rateKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return NextResponse.json({error:'AI recommendations are not configured. Use shop filters.'},{status:503});
 if(!service||!rateKey)return NextResponse.json({error:'Recommendations unavailable. Try shop filters.'},{status:503});
 const ip=request.headers.get('x-nf-client-connection-ip')??'unavailable';
 const hash=createHmac('sha256',rateKey).update('recommendations:'+ip).digest('hex');
 const {data:allowed,error:limitError}=await service.rpc('consume_submission_rate_limit',{p_key_hash:hash});
 if(limitError)return NextResponse.json({error:'Recommendations unavailable. Try shop filters.'},{status:503});
 if(!allowed)return NextResponse.json({error:'Please wait before requesting more recommendations.'},{status:429,headers:{'Retry-After':'600'}});
 try{
 const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_RECOMMENDATION_MODEL||'gpt-4.1-mini',response_format:{type:'json_object'},messages:[{role:'system',content:'Select at most three product IDs from the supplied catalogue, matching the user request. Return JSON {ids:string[]}. Never invent IDs.'},{role:'user',content:JSON.stringify({request:input.prompt,catalogue:candidates.map(p=>({id:p.id,title:p.title,description:p.description,price:p.price}))})}]}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Provider unavailable');
 const result=await response.json();const ids:unknown=JSON.parse(result.choices[0].message.content).ids;
 if(!Array.isArray(ids))throw Error('Invalid result');
 return NextResponse.json({products:candidates.filter(p=>ids.slice(0,3).includes(p.id)).map(p=>({slug:p.slug,title:p.title,price:p.price}))});
 }catch{return NextResponse.json({error:'Recommendations unavailable. Try shop filters.'},{status:503});}
}
