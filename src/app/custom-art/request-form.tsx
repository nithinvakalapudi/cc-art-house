'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Brush, Check, ChevronRight, ClipboardCheck, CloudUpload, ImageIcon, UserRound } from 'lucide-react';
import BotanicalLeafDecoration from '@/components/botanical-leaf-decoration';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const requestFields = [
  { name: 'size', label: 'Size and orientation', placeholder: 'Example: 18 × 24 inches, portrait orientation', help: 'Approximate is fine. The studio will confirm the final canvas size.' },
  { name: 'style', label: 'Art style you like', placeholder: 'Example: realistic, traditional, minimal, textured…', help: 'You can also mention an artwork from our gallery.' },
  { name: 'medium', label: 'Preferred medium', placeholder: 'Example: acrylic on canvas, watercolour, or open to advice', help: 'Write “open to advice” if you would like the artist to recommend one.' },
  { name: 'frame', label: 'Frame preference', placeholder: 'Example: simple wooden frame, unframed, or unsure', help: 'Framing and its final cost will be confirmed with your quote.' },
  { name: 'complexity', label: 'Details that matter', placeholder: 'Example: 3 people, detailed background, gold accents…', help: 'Mention faces, objects, lettering, background details, or anything essential.' },
  { name: 'priority', label: 'When do you need it?', placeholder: 'Example: before 15 December, flexible, birthday gift…', help: 'A preferred date helps the studio confirm availability.' },
] as const;

export default function CustomArtForm({ signedIn, email, replyEstimate }: { signedIn: boolean; email?: string; replyEstimate?: string }) {
  const router = useRouter();
  const draftKey = 'cc-art-commission-draft';
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) || '{}');
      for (const [name, value] of Object.entries(draft)) {
        const field = formRef.current?.elements.namedItem(name);
        if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)
            && field.type !== 'file' && typeof value === 'string' && !field.value) field.value = value;
      }
    } catch { /* The form remains usable without storage. */ }
  }, []);
  const [stage, setStage] = useState<'details' | 'artwork' | 'review'>('details');
  const [drafting, setDrafting] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');

  async function draftPreferences() {
    const form = formRef.current;
    if (!form || drafting) return;
    const fields = new FormData(form);
    const idea = String(fields.get('description') ?? '').trim();
    if (idea.length < 10) {
      setDraftMessage('Write a short idea first so Gemini has something to work with.');
      return;
    }
    setDrafting(true);
    setDraftMessage('Drafting preferences…');
    try {
      const response = await fetch('/api/custom-art-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, type: fields.get('painting_type') ?? '' }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      let filled = 0;
      for (const name of ['style', 'medium', 'complexity', 'colors']) {
        const field = form.elements.namedItem(name);
        const suggestion = result.draft[name];
        if (!(field instanceof HTMLInputElement) || field.value.trim() || typeof suggestion !== 'string' || !suggestion.trim()) continue;
        field.value = suggestion.trim();
        const section = field.closest('details');
        if (section) section.open = true;
        filled++;
      }
      setDraftMessage(filled ? 'Preferences added. Review and edit them before sending your request.' : 'No blank preferences could be filled from this idea.');
    } catch (error) {
      setDraftMessage(error instanceof Error ? error.message : 'Could not draft preferences.');
    } finally {
      setDrafting(false);
    }
  }
  const [review, setReview] = useState({ type: '', idea: '' });
  function move(next: typeof stage, focusReferences = false) {
    setStage(next);
    requestAnimationFrame(() => {
      const selector = focusReferences ? '#commission-references-heading' : '[data-stage-heading]:not([hidden] *)';
      formRef.current?.querySelector<HTMLElement>(selector)?.focus();
    });
  }
  function nextStage() {
    const form = formRef.current;
    if (!form) return;
    const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('.custom-form-card:not([hidden]) :is(input,textarea,select)');
    for (const field of fields) {
      if (field.validity.valid) continue;
      const preferences = field.closest('details');
      if (preferences) preferences.open = true;
      field.reportValidity();
      return;
    }
    if (stage === 'artwork') {
      const values = new FormData(form);
      setReview({ type: String(values.get('painting_type') ?? ''), idea: String(values.get('description') ?? '') });
    }
    move(stage === 'details' ? 'artwork' : 'review');
  }
  const sending = useRef(false);
  const [message, setMessage] = useState('');
  const [requestId, setRequestId] = useState('');
  const [busy, setBusy] = useState(false);
  const [referenceCount, setReferenceCount] = useState(0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stage !== 'review') { nextStage(); return; }
    if (sending.current) return;
    if (!signedIn) {
      const fields = new FormData(event.currentTarget);
      for (const key of ['customer_name', 'email', 'phone', 'references']) fields.delete(key);
      try { sessionStorage.setItem(draftKey, JSON.stringify(Object.fromEntries(fields))); } catch {}
      router.push('/account?returnTo=custom-art');
      return;
    }
    sending.current = true;
    setBusy(true);
    setMessage('');
    const form = event.currentTarget;
    try {
      const response = await fetch('/api/custom-orders', { method: 'POST', body: new FormData(form) });
      const data = await response.json().catch(() => ({}));
      if (typeof data.id === 'string') {
        try { sessionStorage.removeItem(draftKey); } catch {}
        form.reset();
        setReferenceCount(0);
        setRequestId(data.id);
        setMessage(data.error || `Request submitted. Your request number is ${data.id.slice(0, 8).toUpperCase()}.`);
        return;
      }
      setMessage(data.error || 'We could not submit your request. Please try again.');
    } catch {
      setMessage('We could not connect. Check your connection and try again.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (requestId) return <section className="custom-form-success" role="status">
    <p>{message}</p>
    <p>{replyEstimate || 'The studio will review your brief and post a quote in your account.'}</p>
    <Link href={`/account/custom-orders#request-${requestId}`}>Track this request →</Link>
  </section>;



  return <form ref={formRef} className="custom-brief-form commission-form" noValidate method="post" action="/api/custom-orders" encType="multipart/form-data" onSubmit={submit}>
    <ol className="commission-progress" aria-label="Request progress">
      {['Your details', 'Artwork', 'References'].map((label, index) => {
        const current = stage === 'details' ? 0 : stage === 'artwork' ? 1 : 3;
        return <li key={label} aria-current={current === index ? 'step' : undefined}><span>{current > index ? <Check size={15} aria-label="Completed"/> : index + 1}</span>{label}</li>;
      })}
    </ol>
    <section className="custom-form-card" hidden={stage !== 'details'}>
      <div className="custom-form-card-heading"><span><UserRound size={20}/></span><div><h3 data-stage-heading tabIndex={-1}>Your details</h3><p>So the studio can discuss your idea and quotation with you.</p></div></div>
      {signedIn && <div className="form-grid">
        <label className="field">Your name<input required name="customer_name" autoComplete="name" minLength={2} maxLength={120} placeholder="Enter your full name"/></label>
        <label className="field">Email address<input required type="email" name="email" autoComplete="email" defaultValue={email} placeholder="you@example.com"/></label>
        <label className="field">Mobile number<input required type="tel" name="phone" autoComplete="tel" minLength={7} maxLength={25} placeholder="+91 00000 00000"/></label>

      </div>}
        <label className="field">What would you like us to make?<select required name="painting_type" defaultValue=""><option value="" disabled>Choose a type</option><option>Personal portrait</option><option>Pet portrait</option><option>Wedding keepsake</option><option>Traditional painting</option><option>Something else</option></select></label>
    </section>

    <section className="custom-form-card" hidden={stage !== 'artwork'}>
      <div className="custom-form-card-heading"><span><Brush size={20}/></span><div><h3 data-stage-heading tabIndex={-1}>Describe your artwork</h3><p>Share the story, mood, people, place, and feeling you want the painting to hold.</p></div></div>

      <label className="field"><span>Your idea</span><textarea required name="description" minLength={10} maxLength={5000} rows={6} placeholder="Tell us what you imagine, who or what should appear, and what makes this artwork meaningful…"/></label>
      {signedIn && <div>
        <button type="button" className="button outline" disabled={drafting} onClick={draftPreferences}>Fill details with AI</button>
        <p className="muted">Write your idea first. The form uses it to suggest a style, medium, colours, and composition details in the fields below. Your idea stays as you wrote it.</p>
        <p role="status">{draftMessage}</p>
      </div>}
      <details><summary>Size, medium and other preferences (optional)</summary><div className="custom-text-grid">
        {requestFields.map(field => <label className="field custom-guided-field" key={field.name}>{field.label}<input name={field.name} minLength={2} maxLength={field.name === 'complexity' ? 500 : field.name === 'size' ? 120 : 200} placeholder={field.placeholder}/><small>{field.help}</small></label>)}
      </div>
      <div className="form-grid custom-detail-grid">
        <label className="field">Exact measurements, if any<input name="dimensions" maxLength={120} placeholder="Wall space, canvas dimensions, or leave blank"/></label>
        <label className="field">Preferred colours<input name="colors" maxLength={200} placeholder="Warm earth tones, blues, match my room…"/></label>
        <label className="field">Budget range (optional)<input type="number" min="0" name="budget" inputMode="numeric" placeholder="₹"/></label>
        <label className="field">Preferred delivery date (optional)<input type="date" name="delivery_date"/></label>
      </div></details>
    </section>

    <section className="custom-form-card" hidden={stage !== 'artwork'}>
      <div className="custom-form-card-heading"><span><ImageIcon size={20}/></span><div><h3 id="commission-references-heading" tabIndex={-1}>Add visual references</h3><p>Upload photos, room colours, poses, or artwork references. Clear images help the artist quote accurately.</p></div></div>
      {signedIn ? <label className="custom-upload-box">
        <input aria-label="Reference photos" type="file" name="references" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setReferenceCount(event.target.files?.length || 0)}/>
        <CloudUpload size={28} aria-hidden="true"/><strong>{referenceCount ? `${referenceCount} reference ${referenceCount === 1 ? 'image' : 'images'} selected` : 'Choose reference images'}</strong>
        <span>Up to 3 JPG, PNG, or WebP files · 5 MB each</span>
      </label> : <p>Sign in after drafting your brief to attach reference photos.</p>}
      <label className="field custom-instructions">Anything else the artist should know?<textarea name="instructions" maxLength={5000} rows={4} placeholder="Framing notes, delivery details, elements to avoid, or any questions…"/></label>
    </section>

    {stage === 'review' && <div className="commission-review">
      <h3 data-stage-heading tabIndex={-1}><ClipboardCheck size={24}/> Review your request</h3>
      <p>Make sure your brief is ready for the artist.</p>
      {[
        { title: 'Your details', text: review.type, target: 'details' as const, Icon: UserRound },
        { title: 'Artwork preferences', text: review.idea, target: 'artwork' as const, Icon: Brush },
        { title: 'Reference images', text: referenceCount ? referenceCount + ' selected' : 'No images selected', target: 'artwork' as const, Icon: ImageIcon },
      ].map(({ title, text, target, Icon }) => <div key={title} className="commission-review-row"><Icon size={23} aria-hidden="true"/><div><h4>{title}</h4><p>{text}</p></div><button type="button" aria-label={`Edit ${title.toLowerCase()}`} onClick={() => move(target, title === 'Reference images')}>Edit <ChevronRight size={16}/></button></div>)}
    <aside className="custom-quote-note"><BotanicalLeafDecoration className="commission-review-leaf"/><div><span className="craft-eyebrow">PERSONAL QUOTATION</span><h3>Your request is reviewed by the artist</h3><p>Custom artwork is priced after the studio reviews the size, detail, medium, references, and timeline. You will receive the final quote before work begins.</p></div><ol><li>Submit your brief</li><li>Discuss and approve the quote</li><li>Track progress in your account</li></ol></aside>

    </div>}
    {message && <div role="alert" className="custom-form-error">{message}</div>}
    <button className="commission-primary" type="submit" disabled={busy || drafting}>{busy ? 'Sending your request…' : stage === 'details' ? 'Continue to artwork' : stage === 'artwork' ? 'Review request' : signedIn ? 'Send my custom art request' : 'Save draft and sign in'}<ArrowRight size={19}/></button>
    {stage !== 'details' && <button className="button outline commission-back" type="button" onClick={() => move(stage === 'review' ? 'artwork' : 'details')}>{stage === 'review' ? 'Back to artwork details' : 'Back to your details'}</button>}
    <p className="custom-submit-note">No payment is taken now. The studio confirms the quote, timeline, and payment plan with you first.</p>
  </form>;
}
