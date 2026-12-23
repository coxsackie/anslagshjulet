/**
 * Filtret i listan. Adressens parametrar är filtrets hela tillstånd, t.ex. ?steg=postdok&amne=cancer.
 * Vilka val ett program hör till räknas ut vid bygget (listing.ts); här jämförs bara värden.
 */
export const FACETS = ['steg', 'yrke', 'amne', 'stod', 'typ', 'niva', 'datum', 'kalla', 'inom'] as const;
/** ort = valet "Var arbetar du?". larosate och region finns kvar för gamla länkar och lärosätenas sidor. */
export const PLACES = ['larosate', 'region', 'ort'] as const;
export const SORTS = ['stanger', 'oppnar', 'finansiar'] as const;

export type Facet = (typeof FACETS)[number];
export type Place = (typeof PLACES)[number];
export type Sort = (typeof SORTS)[number];

export interface ListItem {
  id: string;
  /** Sökbar text, redan normaliserad med searchable(). */
  text: string;
  /** Val som programmet ska visas för. */
  facets: Record<Facet, string[]>;
  /** Lärosäten, regioner och orter som programmet är begränsat till. Tom lista = ingen känd begränsning. */
  places: Record<Place, string[]>;
  order: Record<Sort, number>;
}

/** Gemener utan accenter och skiljetecken, så att "halsa" hittar "Hälsa". */
export const searchable = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Korta ord måste börja ett ord, så att "KI" inte träffar "psykiatri". Längre ord får stå inne i ett ord ("barncancer"). */
const hasWord = (text: string, word: string) => (word.length <= 3 ? ` ${text}`.includes(` ${word}`) : text.includes(word));

export function matches(item: ListItem, params: URLSearchParams): boolean {
  for (const facet of FACETS) {
    const chosen = params.getAll(facet).filter(Boolean);
    if (chosen.length > 0 && !chosen.some((value) => item.facets[facet].includes(value))) return false;
  }

  // Ett program döljs bara om det är knutet till andra platser än de valda. Räcker att en av platserna stämmer.
  const chosenAt = (place: Place) => params.getAll(place).filter(Boolean);
  const tied = PLACES.filter((place) => chosenAt(place).length > 0 && item.places[place].length > 0);
  if (tied.length > 0 && !tied.some((place) => chosenAt(place).some((value) => item.places[place].includes(value)))) return false;

  return searchable(params.get('q') ?? '').split(' ').every((word) => hasWord(item.text, word));
}

export function sortOf(params: URLSearchParams): Sort {
  const value = params.get('sort') as Sort;
  return SORTS.includes(value) ? value : 'stanger';
}
