import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { eventsOf, monthsBefore } from '../src/lib/events.ts';
import { allFeeds, feedChoices, ortFeeds } from '../src/lib/feeds.ts';
import { feedName, feedQuery } from '../src/lib/form.ts';
import { icsCalendar, icsEvent } from '../src/lib/ics.ts';
import { changesOf, rssFeed, rssItem } from '../src/lib/rss.ts';
import type { Program } from '../src/lib/schema.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const TODAY = '2026-12-16';
const v = loadVocabulary();
const data = loadDataset();
const baseline = JSON.parse(readFileSync('data/baseline.json', 'utf8'));
const base = data.programs[0].data;

const program = (dates: Partial<Program['dates']>, status = 'Aktiv'): Program => ({
  ...base, id: 'F900', status,
  dates: {
    opens_text: '-', closes_text: '-', basis: '-', status: 'Återkommande period – ej bekräftad för nästa omgång',
    opens_months: [], opens_precision: null, closes_months: [], closes_precision: null, next_opening: null, next_deadline: null, ...dates,
  },
});
const months = (opens: number[], closes: number[], precision = 'month') => ({
  opens_months: opens, opens_precision: opens.length ? precision : null, closes_months: closes, closes_precision: closes.length ? precision : null,
});
const events = (dates: Partial<Program['dates']>, today = TODAY) => eventsOf(program(dates), today).map((e) => [e.date, e.label]);

describe('händelser', () => {
  it('återkommande period: månadens första dag, märkt beräknad, förberedelse tre månader före', () => {
    expect(events(months([4], [5]))).toEqual([
      ['2027-01-01', 'Börja förbereda (beräknad)'],
      ['2027-04-01', 'Öppnar i april (beräknad)'],
      ['2027-05-01', 'Sista ansökningsdag i maj (beräknad)'],
    ]);
  });
  it('bara kommande händelser: det som redan har varit kommer tillbaka nästa år', () => {
    expect(events(months([2], [3])).map(([date]) => date)).toEqual(['2027-02-01', '2027-03-01', '2027-11-01']);
  });
  it('omgång över nyår: sista dagen hamnar året efter öppningen', () => {
    expect(events(months([11], [1])).map(([date]) => date)).toEqual(['2027-01-01', '2027-08-01', '2027-11-01']);
  });
  it('bekräftade datum visas exakt och utan "beräknad"', () => {
    expect(events({ ...months([4], [5]), next_opening: '2027-04-06', next_deadline: '2027-05-04' })).toEqual([
      ['2027-01-06', 'Börja förbereda (beräknad)'],
      ['2027-04-06', 'Öppnar'],
      ['2027-05-04', 'Sista ansökningsdag'],
    ]);
  });
  it('händelsen behåller sitt id när datumet bekräftas', () => {
    const ids = (dates: Partial<Program['dates']>) => eventsOf(program(dates), TODAY).map((e) => e.uid).sort();
    expect(ids({ ...months([4], [5]), next_opening: '2027-04-06', next_deadline: '2027-05-04' })).toEqual(ids(months([4], [5])));
    expect(ids({ ...months([11], [1]), next_deadline: '2027-01-14' })[0]).toBe('F900-2026-stanger@anslagshjulet');
    expect(ids(months([11], [1]))).toContain('F900-2026-stanger@anslagshjulet');
  });
  it('okänd öppning: förberedelse tre månader före stängningsmånaden', () => {
    expect(events(months([], [6]))).toEqual([['2027-03-01', 'Börja förbereda (beräknad)'], ['2027-06-01', 'Sista ansökningsdag i juni (beräknad)']]);
  });
  it('bekräftad deadline utan bekräftad öppning skapar ingen öppningshändelse', () => {
    expect(events({ ...months([4], [5]), next_deadline: '2027-05-04' }).map(([, label]) => label)).toEqual(['Börja förbereda (beräknad)', 'Sista ansökningsdag']);
    expect(events({ ...months([9], [1]), next_deadline: '2027-01-29' })).toEqual([['2027-01-29', 'Sista ansökningsdag']]);
  });
  it('årstid skrivs som årstid och ligger på dess första dag', () => {
    expect(events(months([4], [], 'season'))).toEqual([['2027-03-01', 'Öppnar på våren (beräknad)'], ['2027-12-01', 'Börja förbereda (beräknad)']]);
  });
  it('annonsering kallas aldrig öppning', () => {
    expect(events({ ...months([2], []), opens_kind: 'announcement' })).toEqual([['2027-02-01', 'Annonseras i februari (beräknad)']]);
  });
  it('vartannat år, ingen fast period, löpande, pausad och avslutad', () => {
    expect(events({ ...months([4], [4]), recurrence: 'biennial', next_year: 2028 })).toEqual([]);
    expect(events({ ...months([4], [5]), recurrence: 'biennial', next_year: 2028 }, '2027-12-16').map(([date]) => date)).toEqual(['2028-01-01', '2028-04-01', '2028-05-01']);
    expect(events({ ...months([4], [5]), recurrence: 'irregular' })).toEqual([]);
    expect(events({ status: 'Löpande ansökan' })).toEqual([]);
    for (const status of ['Pausad', 'Avslutad']) expect(eventsOf(program(months([4], [5]), status), TODAY)).toEqual([]);
  });
  it('tre månader före en dag som inte finns blir månadens sista dag', () => {
    expect([monthsBefore('2027-05-31', 3), monthsBefore('2027-01-15', 3), monthsBefore('2027-12-01', 3)]).toEqual(['2027-02-28', '2026-10-15', '2027-09-01']);
  });
  it('all data, hela året: inget i det förflutna, unika id, bekräftat bara när datumet står i filen', () => {
    for (const today of ['2026-12-16', '2027-01-31', '2027-02-28', '2027-06-30', '2027-09-01', '2027-11-30']) {
      for (const { data: p } of data.programs) {
        const list = eventsOf(p, today);
        expect(new Set(list.map((e) => e.uid)).size).toBe(list.length);
        for (const e of list) {
          expect(e.date >= today).toBe(true);
          if (e.confirmed) expect(e.date).toBe(e.kind === 'opens' ? p.dates.next_opening : p.dates.next_deadline);
          else {
            expect(e.label).toContain('(beräknad)');
            if (e.kind === 'opens' && p.dates.opens_precision === 'month') expect(p.dates.opens_months).toContain(+e.date.slice(5, 7));
            if (e.kind === 'closes' && p.dates.closes_precision === 'month') expect(p.dates.closes_months).toContain(+e.date.slice(5, 7));
          }
        }
        if (p.dates.next_deadline && p.dates.next_deadline >= today && p.status === 'Aktiv') expect(list.map((e) => e.date)).toContain(p.dates.next_deadline);
      }
    }
  });
});

describe('kalenderfilen', () => {
  const entry = (event: ReturnType<typeof eventsOf>[number]) =>
    icsEvent({ event, program: 'Åäö; test, med \\ tecken', funder: 'Stiftelsen för årligt återkommande långa finansiärsnamn', opensText: 'a\nb', closesText: 'c', url: 'https://x.se/p', changed: '2026-12-15' });
  const list = eventsOf(program({ ...months([4], [5]), next_opening: '2027-04-06', next_deadline: '2027-05-04' }), TODAY);
  it('rader är högst 75 byte, slutar med CRLF och kan vecklas ut igen', () => {
    const text = icsCalendar('Namn', list.map(entry));
    expect(text.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    for (const line of text.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(text.replaceAll('\r\n ', '')).toContain(String.raw`SUMMARY:Öppnar: Åäö\; test\, med \\ tecken – Stiftelsen för årligt återkommande långa finansiärsnamn`);
  });
  it('påminner 14 och 3 dagar före bekräftad sista dag, men bara 14 dagar före en beräknad', () => {
    const triggers = (e: (typeof list)[number]) => entry(e).match(/TRIGGER:.*/g)?.map((t) => t.trim()) ?? [];
    expect(list.map(triggers)).toEqual([[], [], ['TRIGGER:-P13DT15H', 'TRIGGER:-P2DT15H']]);
    expect(triggers({ ...list[2], confirmed: false })).toEqual(['TRIGGER:-P13DT15H']);
  });
});

describe('flödena', () => {
  it('ett per kombination, med unika filnamn', () => {
    const feeds = allFeeds(v);
    const expected = Object.values(feedChoices(v)).reduce((product, options) => product * (options.length + 1), 1);
    expect(feeds).toHaveLength(expected);
    expect(new Set(feeds.map((f) => f.file)).size).toBe(expected);
    expect(feeds.every((f) => /^[a-z0-9_-]+$/.test(f.file))).toBe(true);
  });
  it('filnamnen är desamma i webbläsaren oavsett ordning på valen', () => {
    expect(feedName(new URLSearchParams('amne=cancer&steg=postdok'))).toBe('postdok_cancer');
    expect(feedName(new URLSearchParams())).toBe('alla-program');
    expect(feedQuery(new URLSearchParams('q=x&steg=postdok&sort=oppnar'))).toBe('?steg=postdok');
  });
});

describe('RSS', () => {
  const changes = changesOf(data, v, baseline);
  it('en post per program och dag, nyast först, och bara program som tillkommit efter importen kallas nya', () => {
    expect(new Set(changes.map((c) => c.guid)).size).toBe(changes.length);
    expect(changes.map((c) => c.date)).toEqual(changes.map((c) => c.date).sort().reverse());
    const added = data.programs.map((p) => p.data.id).filter((id) => !baseline.programs[id]);
    expect(changes.filter((c) => c.title.startsWith('Nytt')).map((c) => c.program.id).sort()).toEqual(added.sort());
    expect(changes.every((c) => c.lines.length > 0)).toBe(true);
  });
  it('visar nytt och gammalt värde ordagrant', () => {
    const change = changes.find((c) => c.program.id === 'F038')!;
    expect(change.title).toBe('Ändrat: Projekt – Cancerfonden');
    expect(change.lines).toContain('Öppnar: 3 mars 2027 (tidigare: Vår; 2027 mars)');
  });
  it('nytt program märks som nytt', () => {
    const { [base.id]: _, ...programs } = baseline.programs;
    const copy = structuredClone(data);
    copy.programs[0].data.evidence = [{ field: 'amount', old: null, new: 'A & B <c>', date: '2026-12-20', by: 'human', note: 'x' }];
    const [first] = changesOf(copy, v, { ...baseline, programs });
    expect(first.title).toMatch(/^Nytt program: /);
    expect(first.lines).toEqual(['Belopp: A & B <c>']);
    expect(rssItem(first, 'https://x.se')).toContain('A &amp;amp; B &amp;lt;c&amp;gt;');
  });
  it('flödet pekar på stilmallen direkt efter XML-raden', () => {
    const feed = rssFeed({ name: 'A', home: 'https://x.se/', self: 'https://x.se/rss/a.xml', style: '/rss/stil.css', items: [] });
    expect(feed.split('\n').slice(0, 2)).toEqual(['<?xml version="1.0" encoding="UTF-8"?>', '<?xml-stylesheet type="text/css" href="/rss/stil.css"?>']);
  });
});

describe('flöden per ort', () => {
  it('ett flöde per region, med regionens id som fast filnamn', () => {
    const feeds = ortFeeds(data, v);
    expect(feeds.map((f) => f.id)).toEqual(data.regions.map((r) => r.id));
    expect(feeds.find((f) => f.id === 'skane')!.title).toBe('Anslagshjulet · Lokala och regionala · Skåne (Lund, Malmö)');
  });
  it('ort följer med till prenumerationssidan men ändrar inte de vanliga filnamnen', () => {
    const params = new URLSearchParams('niva=lokala&ort=skane&stod=resa-vistelse');
    expect(feedQuery(params)).toBe('?niva=lokala&ort=skane');
    expect(feedName(params)).toBe('lokala');
  });
});
