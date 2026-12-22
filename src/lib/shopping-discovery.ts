export const occasions = [
  { slug: 'birthday', label: 'Birthday' },
  { slug: 'anniversary', label: 'Anniversary' },
  { slug: 'wedding', label: 'Wedding' },
  { slug: 'housewarming', label: 'Housewarming' },
  { slug: 'festival', label: 'Festivals' },
] as const;

export const budgets = [500, 1000, 2000, 3000] as const;

export function budgetLimit(value?: string) {
  if (value === '1') return 3000;
  return budgets.find(amount => String(amount) === value);
}

export function matchesOccasion(occasion: string | undefined, category: string | undefined) {
  if (!occasions.some(item => item.slug === occasion)) return true;
  if (occasion === 'housewarming' || occasion === 'festival') {
    return ['traditional-art', 'custom-hampers', 'mini-bouquets', 'custom-gift-cards'].includes(category ?? '');
  }
  return ['mini-bouquets', 'mini-custom-fridge-magnets', 'custom-keychains', 'custom-gift-cards', 'custom-hampers'].includes(category ?? '');
}
export const recipients = [
 {slug:'family',label:'Family'},
 {slug:'partner',label:'Partner'},
 {slug:'friend',label:'Friends'},
 {slug:'colleague',label:'Colleagues'}
] as const;
export function matchesRecipient(recipient:string|undefined,category:string|undefined){
 if(!recipients.some(r=>r.slug===recipient)) return true;
 if(recipient==='family') return ['traditional-art','mini-custom-fridge-magnets','custom-hampers','custom-gift-cards'].includes(category??'');
 if(recipient==='partner') return ['mini-bouquets','mini-custom-fridge-magnets','custom-keychains','custom-gift-cards','custom-hampers'].includes(category??'');
 return ['custom-keychains','custom-gift-cards','custom-hampers','mini-bouquets','mini-custom-fridge-magnets'].includes(category??'');
}
