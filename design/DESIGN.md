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

## Typografi (Google Fonts)
- Rubriker: **Familjen Grotesk** 700, tät spärr (−0,02 em). H1 64 px på dator.
- Brödtext: **IBM Plex Sans** 400/500/600, 15–19 px.
- Datum, siffror, etiketter i versaler: **IBM Plex Mono** 400/500.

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
