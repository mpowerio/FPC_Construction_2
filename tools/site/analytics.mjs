// Analytics may ship only while privacy.html says so, in both languages (used by build.mjs and policies.test.mjs).
export function analyticsDisclosureProblems(id, privacyHtml) {
  const cut = privacyHtml.indexOf('<article class="doc" id="es"');
  const problems = [];
  if (cut < 0) return ['privacy.html: Spanish section not found'];
  for (const [lang, part] of [['English', privacyHtml.slice(0, cut)], ['Spanish', privacyHtml.slice(cut)]]) {
    if (id && !(part.includes('Google Analytics') && part.includes(id))) problems.push(`privacy.html (${lang}) does not disclose Google Analytics ${id}`);
    if (id && /have not added analytics|no hemos agregado a este sitio web herramientas de an/i.test(part)) problems.push(`privacy.html (${lang}) still says there is no analytics`);
    if (!id && part.includes('Google Analytics')) problems.push(`privacy.html (${lang}) describes Google Analytics but it is off`);
  }
  return problems;
}
export function assertAnalyticsDisclosed(id, privacyHtml) {
  const problems = analyticsDisclosureProblems(id, privacyHtml);
  if (problems.length) throw new Error(problems.join('; '));
}
