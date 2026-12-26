'use client';

import { formatGiftSize, giftSizePattern } from '@/lib/gift-size';

export default function AdminProductSizes({ sizes = [], prices = [] }: { sizes?: string[]; prices?: number[] }) {
  return <fieldset className="field full">
    <legend>Personalized gift sizes</legend>
    <p className="muted">Enter Standard for one fixed option, or enter one or four finished sizes as width x height, for example 4 x 5. Enter the price before any listing discount.</p>
    <div className="form-grid">
      {[0, 1, 2, 3].map(index => <div key={index}><label className="field">
        Size option {index + 1}
        <input name="personalization_size" defaultValue={sizes[index] ?? ''} maxLength={120} placeholder="4 x 5" pattern={index === 0 ? '(?:Standard|' + giftSizePattern + ')' : giftSizePattern}
          title="Enter Standard for a fixed option, or two numbers such as 4 x 5"
          onBlur={event => {
            const formatted = formatGiftSize(event.currentTarget.value);
            if (formatted) event.currentTarget.value = formatted;
          }} />
      </label><label className="field">Price for size {index + 1} (INR)<input name="personalization_price" type="number" min="0.01" max="9999999999.99" step="0.01" defaultValue={prices[index] ?? ""} /></label></div>)}
    </div>
  </fieldset>;
}
