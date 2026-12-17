# Anslagshjulet

Gratis och öppen planeringssajt för forskningsfinansiering inom medicin och hälsa i Sverige.

- Uppdraget, besluten, reglerna och listan över misstänkta fel i datan ligger i det privata förrådet `anslagshjulet-agent` (mappen `projekt/`).

## Köra sajten på din dator

Första gången, hämta paketen:

```bash
npm install
```

Enklast på Mac: dubbelklicka på `Starta Anslagshjulet.command` i mappen. Webbläsaren öppnas av sig själv.

Eller starta sajten i terminalen och öppna http://localhost:4321:

```bash
npm run dev
```

Stäng av med Ctrl + C.

## Kontrollera och bygga

| Kommando | Vad det gör |
|---|---|
| `npm run validate` | Kontrollerar all data och listar felen i klartext |
| `npm run check-agent` | Larmar om agenterna har stannat |
| `npm test` | Kör testerna för datum, validering, filter och sortering |
| `npm run check` | Kontrollerar koden |
| `npm run build` | Validerar och bygger den färdiga sajten i `dist/`. Stoppas om datan har fel |

## Var datan finns

| Plats | Innehåll |
|---|---|
| `data/programs/` | En fil per program |
| `data/funders.yaml`, `sources.yaml`, `institutions.yaml`, `regions.yaml` | Finansiärer, källor, lärosäten och regioner |
| `data/to_verify.yaml` | Namn som ännu inte är granskade |
| `data/baseline.json` | Fingeravtryck av de importerade uppgifterna. Ändra aldrig |
| `config/vocabulary.yaml` | Alla tillåtna taggar och statusar |
| `config/site.yaml` | Sajtens adress, kontaktadressen och om agenten och besöksstatistiken är igång |

## Var sidorna och filtren finns

| Fil | Innehåll |
|---|---|
| `src/pages/program/index.astro` | Sidan *Alla program* |
| `src/pages/program/[slug].astro` | Sidan för ett program |
| `src/pages/index.astro` | Startsidan: de fyra valen, årshjulet, *Stänger snart* och *Börja förbereda* |
| `src/pages/arshjulet.astro` | Sidan *Årshjulet* med en rad per program |
| `src/lib/wheel.ts` | Vilka program som visas i startsidans hjul, *Stänger snart* och *Börja förbereda* |
| `src/lib/year.ts` | Tidslinjen på programsidan, staplarna i årshjulet och varningen efter tolv månader |
| `src/lib/similar.ts` | Urvalet under *Liknande program* |
| `src/pages/prenumerera.astro` | Sidan där man väljer och prenumererar |
| `src/lib/events.ts` | Händelserna *Börja förbereda*, *Öppnar* och *Sista ansökningsdag* |
| `src/lib/feeds.ts`, `ics.ts`, `rss.ts` | Alla kalender- och RSS-flöden (`/kalender/*.ics`, `/rss/*.xml`, `/program/*.ics`) |
| `src/pages/om.astro`, `metod.astro`, `integritet.astro` | Texterna om sajten, metoden och integritet |
| `src/pages/kallor.astro`, `src/lib/sources.ts` | Källsidan med alla källor och listan *Under granskning* |
| `src/pages/ladda-ner.astro`, `src/lib/export.ts` | Nedladdningssidan och filerna `/data/programs.xlsx`, `.csv` och `.json` |
| `src/pages/finansiar/`, `larosate/`, `region/` | Sidorna för finansiärer, lärosäten och regioner |
| `src/pages/tyck-till.astro`, `config/feedback.ts` | Sidan *Tyck till*: mejllänkar med ifylld ämnesrad |
| `src/components/SearchBox.astro`, `src/lib/search.ts` | Sökrutan med direkta träffar |
| `src/lib/listing.ts` | Vilka val varje program visas för (karriärsteg, yrke, ämne) |
| `src/lib/schedule.ts` | Texterna om när program öppnar och stänger |
| `src/lib/filter.ts` | Filtrering, sökning och sortering i webbläsaren |

Dagar kvar, kalendrar och RSS räknas fram när sajten byggs. Därför byggs den om varje natt av GitHub Actions (`.github/workflows/publicera.yml`), som också bygger och publicerar vid varje ändring på main. Den färdiga sajten är ungefär 190 MB, mest kalendrar.

## Ändra en uppgift för hand

Ändra värdet i programmets fil och lägg till en post under `evidence`, annars stoppas bygget:

```yaml
amount: Högst 3 MSEK
evidence:
  - field: amount
    old: Högst 2 MSEK
    new: Högst 3 MSEK
    date: 2026-12-15
    by: human
    quote: "Du kan söka högst 3 miljoner kronor"
    url: https://exempel.se/utlysning
```

Har du uppgiften från något annat än en webbsida kan du skriva `note:` med en motivering i stället för `quote` och `url`.

## Licens

Kod: MIT (`LICENSE`). Data: CC BY 4.0 (`data/LICENSE.md`).
