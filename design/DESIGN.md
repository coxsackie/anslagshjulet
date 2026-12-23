# Design – Anslagshjulet

Godkända designskisser: `Startsida.html` och `Programsida.html` i den här mappen. De är referenser för utseende och innehåll, inte färdig kod. Bygg sajten i vald teknik men behåll uttrycket.

## Känsla
Svensk almanacka eller tidtabell: lugn, saklig. Tunna linjer i stället för kort. Inga färgtoningar, skuggor, ikoner i pastell eller emoji.

## Färger
| Roll | Värde |
|---|---|
| Bakgrund | `#FFFFFF` |
| Yta (rutor, knappar) | `#FFFFFF` |
| Sektionsbakgrund | `#F2F2F2` |
| Text | `#111111` |
| Sekundär text | `#333333` |
| Dämpad text, etiketter | `#595959` |
| Linjer | `#E0E0E0` |
| Ramar | `#BDBDBD` |
| Accent – brådskar, primär knapp | `#B3001B` (vit text på) |
| Brådskande text | `#8F0015` |
| Grön – öppnar, förbered, status OK | `#1A6633` |
| Gul (årshjulet och BETA-raden) | `#F2C200` |
| Sidfot | `#111111` med text `#CCCCCC` |

All text ska ha kontrast minst 4,5:1 (kontrollerat för kombinationerna ovan).

## Typografi (Klarspråk)
- En familj: **IBM Plex Sans** 400/500/600/700, självhostad. Inga webbfonter från andra.
- Brödtext 18 px, radavstånd 1,6, löptext högst cirka 70 tecken per rad.
- Rubriker 700, spärr −0,01 em. H1 cirka 56 px på dator.
- Etiketter med liten bokstav i början, 14 px, 600, sekundär textfärg. Inga versaler eller spärrad text.
- Ingen text under 14 px, utom tättpackade månadsetiketter på smala skärmar.
- Siffror i tabellsiffror (`tabular-nums`). Sista ansökningsdag är störst och fetast i datumkolumnen.

## Länkar och fokus
- Alla länkar i text och listor är understrukna (1 px, 3 px avstånd, 2 px vid hovring). Knappar och valknappar är inte understrukna.
- Fokus: 3 px kontur i textfärg.

## Former
- Val av karriärsteg och profession: helt rundade knappar (pill), minst 44 px höga. Valt läge: mörk fyllning (`#111111`) och ljus text.
- Övriga knappar och fält: hörnradie 10 px.
- Etiketter (taggar): helt rundade.
- Listor och tabeller: tunna linjer mellan raderna, ingen ram runt.

## Årshjulet
Startsidans bildelement. Tolv månader runt en cirkel, en ring per karriärsteg, bågar från öppning till stängning, dagens datum som visare. Ska ritas från data, inte som en statisk bild.

## Rubrik och nyckeltexter
- H1: "Vilka anslag kan du söka – och när?"
- Val: "Jag är …" (Doktorand, Postdok, Tidig forskare, Etablerad, Senior) och "… och arbetar kliniskt som" (Läkare, Sjuksköterska eller barnmorska, Annan vårdprofession, Arbetar inte kliniskt).
- Meny: Alla program · Årshjulet · Källor och metod · Om sajten.
- Ansvarsfriskrivning i sidfoten och på varje programsida (texten står i `src/layouts/Base.astro` och `src/pages/program/[slug].astro`).
