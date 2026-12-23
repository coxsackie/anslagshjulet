import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { FACETS, matches, sortOf } from '../src/lib/filter.ts';
import { buildRows, filterOptions, ortOptions, ortsFor, professionsFor, stepsFor, topicsFor } from '../src/lib/listing.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const v = loadVocabulary();
const data = loadDataset();
const rows = buildRows(data, v, '2026-12-15');
const find = (query: string) => rows.filter((r) => matches(r.item, new URLSearchParams(query)));
const ids = (query: string) => find(query).map((r) => r.program.id);
const OPEN = v.topic_tags.find((t) => t.open)!.value;

describe('regler som aldrig får brytas', () => {
  it('Alla disputerade visas för varje steg efter disputation men inte för doktorand', () => {
    expect(stepsFor(['Alla disputerade'], v)).toEqual(['Postdok', 'Tidig forskare', 'Etablerad', 'Senior']);
    const expected = rows.filter((r) => r.program.tags.career.includes('Alla disputerade')).map((r) => r.program.id);
    for (const step of ['postdok', 'tidig-forskare', 'etablerad', 'senior']) expect(ids(`steg=${step}`)).toEqual(expect.arrayContaining(expected));
  });
  it('Öppet ämne visas för varje ämnesval', () => {
    const open = rows.filter((r) => r.program.tags.topics.includes(OPEN)).map((r) => r.program.id);
    for (const topic of filterOptions(data, v).amne) expect(ids(`amne=${topic.value}`)).toEqual(expect.arrayContaining(open));
    expect(topicsFor(['Cancer'], v)).toEqual(['Cancer']);
  });
  it('bara exclusive döljer ett program för andra yrken', () => {
    expect(professionsFor(['Läkare'], 'exclusive', v)).toEqual(['lakare']);
    expect(professionsFor(['Läkare'], 'unclear', v)).toHaveLength(4);
    const hidden = rows.filter((r) => !r.item.facets.yrke.includes('ej-kliniskt'));
    expect(hidden.every((r) => r.program.tags.profession_requirement === 'exclusive')).toBe(true);
    expect(ids('yrke=sjukskoterska')).not.toContain('F240');
    expect(ids('yrke=lakare')).toContain('F240');
  });
  it('Se villkor och program utan angivet steg visas för alla steg', () => {
    expect(stepsFor(['Se villkor'], v)).toHaveLength(6);
    expect(stepsFor(['Läkare'], v)).toHaveLength(6);
  });
});

describe('lokala, nationella och internationella', () => {
  it('varje geografisk nivå hör till exakt en grupp', () => {
    expect(v.geo_groups.flatMap((g) => g.levels).sort()).toEqual([...v.geo_levels].sort());
  });
  it('knapparna delar upp alla program utan överlapp', () => {
    const groups = v.geo_groups.map((g) => ids(`niva=${g.id}`));
    expect(groups.every((g) => g.length > 0)).toBe(true);
    expect(groups.flat().sort()).toEqual(rows.map((r) => r.program.id).sort());
    expect(ids('niva=lokala&niva=nationella')).toHaveLength(groups[0].length + groups[1].length);
  });
});

describe('Var arbetar du?', () => {
  const local = v.geo_groups.find((g) => g.places)!;
  const row = (id: string) => rows.find((r) => r.program.id === id)!;
  it('bara en grupp har ortval, och det är de lokala', () => {
    expect(v.geo_groups.filter((g) => g.places).map((g) => g.id)).toEqual(['lokala']);
  });
  it('nationella och internationella program hör aldrig till en ort och visas för varje ort', () => {
    const others = rows.filter((r) => !local.levels.includes(r.program.tags.geo_level));
    expect(others.every((r) => r.item.places.ort.length === 0)).toBe(true);
    for (const ort of ortOptions(data)) expect(ids(`ort=${ort.value}`)).toEqual(expect.arrayContaining(others.map((r) => r.program.id)));
  });
  it('lärosätet ger orten när programmet saknar egna regioner', () => {
    expect(row('F100').item.places.ort).toEqual(['stockholm']);
    expect(row('F143').item.places.ort).toEqual(['vastra-gotaland']);
  });
  it('programmets egna regioner går före lärosätena', () => {
    // Crafoord har SLU, vars huvudort är Uppsala, men gäller Alnarp i Skåne.
    expect(row('F147').item.places.ort).not.toContain('uppsala');
    expect(row('F147').item.places.ort).toContain('skane');
  });
  it('ett lokalt program för en annan ort döljs, ett utan känd ort visas', () => {
    expect(ids('ort=skane')).not.toContain('F100');
    expect(ids('ort=stockholm')).toContain('F100');
    expect(row('F113').item.places.ort).toEqual([]);
    expect(ids('ort=skane')).toContain('F113');
  });
  it('flera orter visar de lokala programmen för var och en av dem', () => {
    const both = ids('ort=skane&ort=stockholm');
    expect(both).toContain('F100');
    expect(both).toContain('F147');
    expect(both).toEqual(expect.arrayContaining(ids('ort=skane')));
    expect(both).toEqual(expect.arrayContaining(ids('ort=stockholm')));
    expect(ids('ort=skane&ort=uppsala')).not.toContain('F100');
  });
  it('flera områden visar program för något av dem', () => {
    const [a, b] = ['cancer', 'barn-och-unga'];
    const [onlyA, onlyB] = [ids(`amne=${a}`), ids(`amne=${b}`)];
    expect(onlyA.length).toBeGreaterThan(0);
    expect(onlyB.some((id) => !onlyA.includes(id))).toBe(true);
    expect(new Set(ids(`amne=${a}&amne=${b}`))).toEqual(new Set([...onlyA, ...onlyB]));
  });
  it('nästan alla lokala program har en ort, och varje ort har minst ett program', () => {
    const locals = rows.filter((r) => local.levels.includes(r.program.tags.geo_level));
    expect(locals.filter((r) => r.item.places.ort.length === 0).map((r) => r.program.id)).toEqual(['F113', 'F119']);
    for (const ort of ortOptions(data)) expect(locals.some((r) => r.item.places.ort.includes(ort.value))).toBe(true);
  });
  it('orten följer bara med när programmet är lokalt', () => {
    const national = { ...row('F100').program, tags: { ...row('F100').program.tags, geo_level: 'Nationell' } };
    expect(ortsFor(national, data, v)).toEqual([]);
  });
});

describe('filter', () => {
  it('visar alla program utan val och inga avslutade', () => {
    expect(find('')).toHaveLength(data.programs.filter((p) => p.data.status !== 'Avslutad').length);
    const ended = structuredClone(data);
    ended.programs[0].data.status = 'Avslutad';
    expect(buildRows(ended, v, '2026-12-15').map((r) => r.program.id)).not.toContain(ended.programs[0].data.id);
  });
  it('flera val i samma filter breddar, val i olika filter smalnar av', () => {
    const both = ids('amne=cancer&amne=odontologi');
    expect(both).toEqual(expect.arrayContaining([...ids('amne=cancer'), ...ids('amne=odontologi')]));
    expect(ids('amne=cancer&steg=doktorand')).toEqual(ids('amne=cancer').filter((id) => ids('steg=doktorand').includes(id)));
  });
  it('lärosäte döljer bara program som är knutna till andra lärosäten', () => {
    const shown = find('larosate=karolinska-institutet');
    expect(shown.some((r) => r.program.tags.institutions.length === 0)).toBe(true);
    expect(shown.every((r) => r.program.tags.institutions.length === 0 || r.program.tags.institutions.includes('karolinska-institutet'))).toBe(true);
  });
  it('det räcker att lärosäte eller region stämmer', () => {
    const query = 'larosate=karolinska-institutet&region=uppsala';
    const both = rows.find((r) => r.program.tags.regions.includes('uppsala') && r.program.tags.institutions.includes('uppsala-universitet'))!;
    expect(ids(query)).toContain(both.program.id);
    expect(ids('larosate=karolinska-institutet&region=stockholm')).not.toContain(both.program.id);
  });
  it('fritext bryr sig inte om versaler, ordning eller prickar', () => {
    expect(ids('q=CANCERFONDEN projekt')).toContain('F038');
    expect(ids('q=projekt+cancerfonden')).toContain('F038');
    expect(ids('q=hjartlung')).toEqual([]);
    expect(ids('q=!')).toHaveLength(rows.length);
  });
  it('korta sökord träffar bara ordbörjan, längre även inne i ord', () => {
    expect(find('q=ki').every((r) => /(^| )ki/.test(r.item.text))).toBe(true);
    expect(ids('q=cancer')).toContain('F044');
  });
  it('bindestreck och prickar spelar ingen roll', () => {
    expect(ids('q=hjart-lungfonden')).toEqual(ids('q=Hjärt-Lungfonden'));
  });
  it('varje filtervärde är unikt och ger minst ett program eller är tomt i datan', () => {
    const options = filterOptions(data, v);
    for (const facet of FACETS) {
      const values = options[facet].map((o) => o.value);
      expect(new Set(values).size).toBe(values.length);
      for (const row of rows) for (const value of row.item.facets[facet]) expect(values).toContain(value);
    }
  });
});

describe('sortering', () => {
  it('okänt värde ger standardsorteringen', () => {
    expect(sortOf(new URLSearchParams('sort=x'))).toBe('stanger');
    expect(sortOf(new URLSearchParams('sort=finansiar'))).toBe('finansiar');
  });
  it('bekräftade datum kommer först och i tidsordning', () => {
    const days = rows.map((r) => r.schedule.closes.daysLeft);
    const confirmed = days.filter((d) => d !== undefined);
    expect(days.slice(0, confirmed.length)).toEqual([...confirmed].sort((a, b) => a - b));
  });
});
