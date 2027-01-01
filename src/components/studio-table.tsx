'use client';
import { Children, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';

type RecordInfo = { text:string; state:string };
export default function StudioTable({headers,records,children,hint,label}:{
  headers:string[]; records:RecordInfo[]; children:ReactNode; hint:string; label:string
}) {
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('');
  const rows=Children.toArray(children);
  const options=Array.from(new Set(records.map(r=>r.state)));
  const filter=options.includes(status)?status:'';
  const visible=rows.filter((_,index)=>{
    const r=records[index];
    return r && (!filter || filter===r.state) && r.text.toLowerCase().includes(query.trim().toLowerCase());
  });
  return <>
    {!!records.length && <div className="studio-tools">
      <label className="studio-find"><Search size={17} aria-hidden/><input type="search" aria-label={hint} placeholder={hint} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label="Filter by status" value={filter} onChange={e=>setStatus(e.target.value)}>
        <option value="">All statuses</option>{options.map(o=><option key={o} value={o}>{o.replaceAll('_',' ')}</option>)}
      </select>
      <span role="status">{visible.length} of {records.length}</span>
      {(query||filter) && <button type="button" onClick={()=>{setQuery('');setStatus('')}}>Clear</button>}
    </div>}
    {visible.length>0 ? <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="table studio-records"><thead><tr>{headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{visible}</tbody></table>
    </div> : records.length>0 ? <p className="admin-empty-state">No matches. Clear the filters to see all records.</p>:null}
  </>;
}
