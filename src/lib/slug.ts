/** Text till adressvänlig form: "Öppet ämne" blir "oppet-amne". */
export const slugify = (value: string) =>
  value.toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/:s(?![a-zåäö])/g, 's').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
