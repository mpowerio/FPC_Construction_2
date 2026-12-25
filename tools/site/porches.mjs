// HOLD: Filemon confirms he offers this and that his license covers it.
//
// Draft page for porches, overhangs, decks and framing. NOTHING here is published while PORCHES.enabled is false:
// no file is written to the site, no sitemap entry, no link. Review it with:
//   node tools/site/build.mjs --porches-preview /tmp/porches
//
// Before anyone sets enabled to true: the owner confirms what he offers and that it is covered for that work,
// real approved photos are added, and the Spanish is read. This repository is public: keep notes about that
// review out of it.
export const PORCHES = {
  enabled: false,
  // Fill both when Filemon confirms; the build refuses to publish without them.
  confirmedBy: '',
  confirmedOn: '',
  hold: 'HOLD: Filemon confirms he offers this and that his license covers it.',
  id: 'porches', type: 'carpentry', photo: null,
  url: { en: '/services/porches-decks-framing/', es: '/es/servicios/porches-decks-estructuras/' },
  en: {
    'meta.title': 'Porches, overhangs, decks & framing in the CSRA | FPC Construction',
    'meta.desc': 'Porches, overhangs, decks and framing around North Augusta, Augusta and Aiken. Ask FPC about a site visit and a written estimate.',
    'service.label': 'Porches, decks & framing', 'service.h': 'Shade and room, built to fit the house.',
    'service.intro': 'A porch to sit on, an overhang to keep the rain off a door, or a deck off the back. Tell FPC what you have in mind for your home across the CSRA.',
    'service.detail.h': 'The house comes first.',
    'service.detail': 'How a new roof or deck meets the house matters as much as how it looks. Attachment, footings, drainage off the roof and the way you use the door all shape the plan.',
    'service.scope.h': 'Work we can discuss',
    'service.scope': 'Overhangs and porch covers, porches, decks and framing. What FPC takes on for your property is stated in the written estimate.',
    'service.prepare.h': 'What to have ready',
    'service.prepare': 'The property town, rough size, a photo of the wall or yard, and any rules from your homeowners association.',
    'service.question': 'Do I need a permit for a porch or deck?',
    'service.answer': 'Ask your city or county building office before work starts. The written estimate should say who applies for any approval.',
  },
  es: {
    'meta.title': 'Porches, aleros, decks y estructuras en el CSRA | FPC Construction',
    'meta.desc': 'Porches, aleros, decks y estructuras de madera en North Augusta, Augusta y Aiken. Pregunte a FPC por una visita y un estimado por escrito.',
    'service.label': 'Porches, decks y estructuras', 'service.h': 'Sombra y espacio, a la medida de la casa.',
    'service.intro': 'Un porche para sentarse, un alero que quite la lluvia de la puerta o un deck atrás. Cuéntele a FPC lo que quiere para su casa en la zona del CSRA.',
    'service.detail.h': 'Primero, la casa.',
    'service.detail': 'Cómo se une un techo o un deck nuevo a la casa importa tanto como cómo se ve. La fijación, las bases, hacia dónde escurre el techo y el uso de la puerta forman el plan.',
    'service.scope.h': 'Trabajos que podemos revisar',
    'service.scope': 'Aleros y cubiertas de porche, porches, decks y estructuras de madera. Lo que FPC hace en su propiedad queda escrito en el estimado.',
    'service.prepare.h': 'Qué información preparar',
    'service.prepare': 'La ciudad de la propiedad, el tamaño aproximado, una foto de la pared o del patio y las reglas de su asociación de vecinos, si hay.',
    'service.question': '¿Necesito permiso para un porche o un deck?',
    'service.answer': 'Pregunte en la oficina de construcción de su ciudad o condado antes de empezar. El estimado por escrito debe decir quién solicita cada autorización.',
  },
};

export function assertPorchesReady(p = PORCHES) {
  if (!p.enabled) return;
  if (!p.confirmedBy || !/^\d{4}-\d{2}-\d{2}$/.test(p.confirmedOn)) throw new Error(`porches page is on HOLD: record confirmedBy and confirmedOn first (${p.hold})`);
}
