/** Valen på sidan "Tyck till". Varje val öppnar ett mejl med egen ämnesrad. */
export const FEEDBACK_KINDS = [
  { value: 'fel', label: 'En uppgift är fel' },
  { value: 'saknas', label: 'Ett program saknas' },
  { value: 'forslag', label: 'Förslag på förbättring' },
  { value: 'berom', label: 'Beröm' },
  { value: 'annat', label: 'Något annat' },
] as const;

