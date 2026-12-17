# Design – Anslagshjulet

Godkända designskisser: `Startsida.html` och `Programsida.html` i den här mappen. De är referenser för utseende och innehåll, inte färdig kod. Bygg sajten i vald teknik men behåll uttrycket.

## Känsla
Svensk almanacka eller tidtabell: lugn, saklig, varm. Tunna linjer i stället för kort. Inga färgtoningar, skuggor, ikoner i pastell eller emoji.

## Färger
| Roll | Värde |
|---|---|
| Bakgrund | `#F7F3EC` |
| Yta (rutor, knappar) | `#FFFDF9` |
| Sektionsbakgrund | `#EFE8DC` |
| Text | `#2B2420` |
| Sekundär text | `#4A3F37` |
| Dämpad text, etiketter | `#6A5B4E` |
| Linjer | `#E3DACD` |
| Ramar | `#C9BDAD` |
| Accent – brådskar, primär knapp | `#C2461F` (vit text på) |
| Brådskande text | `#A8391A` |
| Grön – öppnar, förbered, status OK | `#2F6B57` |
| Ockra (årshjulet och BETA-raden) | `#C9962B` |
| Sidfot | `#2B2420` med text `#D9CDBE` |

All text ska ha kontrast minst 4,5:1 (kontrollerat för kombinationerna ovan).

## Typografi (Google Fonts)
- Rubriker: **Familjen Grotesk** 700, tät spärr (−0,02 em). H1 64 px på dator.
- Brödtext: **IBM Plex Sans** 400/500/600, 15–19 px.
- Datum, siffror, etiketter i versaler: **IBM Plex Mono** 400/500.

## Former
- Val av karriärsteg och profession: helt rundade knappar (pill), minst 44 px höga. Valt läge: mörk fyllning (`#2B2420`) och ljus text.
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
