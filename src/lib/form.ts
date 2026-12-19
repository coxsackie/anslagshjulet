/** Läser och fyller i filterformulären i webbläsaren. Adressparametrarna är samma på alla sidor. */

/** Formulärets val som adressparametrar. Tomma val och standardsorteringen utelämnas. */
export function readForm(form: HTMLFormElement): URLSearchParams {
  const entries = [...new FormData(form)].map(([key, value]) => [key, String(value).trim()]);
  return new URLSearchParams(entries.filter(([key, value]) => value && !(key === 'sort' && value === 'stanger')));
}

export function writeForm(form: HTMLFormElement, params: URLSearchParams) {
  for (const el of form.elements) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) continue;
    const values = params.getAll(el.name);
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = values.includes(el.value);
    else if (el instanceof HTMLInputElement && el.type === 'radio') el.checked = (values[0] ?? '') === el.value;
    else el.value = values[0] ?? (el.name === 'sort' ? 'stanger' : '');
    if (el instanceof HTMLSelectElement && el.selectedIndex < 0) el.selectedIndex = 0;
  }
}

const FEED_KEYS = ['steg', 'yrke', 'amne', 'niva'];
/** De val som följer med till prenumerationssidan. Ort har egna flöden; övriga filter har inga. */
export function feedQuery(params: URLSearchParams): string {
  const query = new URLSearchParams([...params].filter(([key]) => [...FEED_KEYS, 'ort'].includes(key)));
  return query.size ? `?${query}` : '';
}

/** Filnamnet för ett kalender- eller RSS-flöde, t.ex. "postdok_cancer". Namnen får aldrig ändras: folk prenumererar på dem. */
export const feedName = (params: URLSearchParams) =>
  FEED_KEYS.map((key) => params.get(key)).filter(Boolean).join('_') || 'alla-program';
