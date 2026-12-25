// The added homeowner sections of the three service pages: how a visit goes, what moves the price (never a price),
// permits and common questions. What the work includes is said once, in services.mjs.
//
// Truth rules for this file:
// - Scope stays inside what the site already publishes. No years, job counts, ratings, licenses or insurance wording.
// - A permit statement is allowed only with the official page it came from (`href`). Re-check it before editing.
//   Sources read 2026-12-24.
// - Spanish here is a DRAFT until a native speaker reads it (SERVICE_PENDING_ES below).

const SCDES_SEPTIC = 'https://des.sc.gov/permits-regulations/septic-tanks/permits-licenses/septic-tanks-residential-single-home-builder';
const GA_SEPTIC_RULES = 'https://dph.georgia.gov/document/publication/envhealthonsiteruleschapter511-3-1jan2016pdf/download';
const SC811 = 'https://sc811.com/homeowners/';
const GA811 = 'https://georgia811.com/';
const SCDES_STORMWATER = 'https://des.sc.gov/programs/bureau-water/stormwater';
const SCDOT_ACCESS = 'https://www.scdot.org/content/dam/scdot-legacy/business/pdf/accessmgt/trafficengineering/ARMS_2008%20(Update%207-8-2025).pdf';

export const details = {
  septic: {
    en: {
      'visit.h': 'How a visit and estimate go',
      visit: [
        'Call, or send the estimate form. JJ, our AI assistant, answers day or night.',
        'We call you back to set a time.',
        'Filemon looks at the house, the yard and the area around the tank and drain field.',
        'You get a written estimate before any work starts.',
      ],
      'cost.h': 'What affects the cost',
      cost: [
        'New system, repair or drain field replacement.',
        'What the soil and the lay of the land will allow.',
        'The size the home needs, usually based on bedrooms.',
        'How easy it is for equipment to reach the work.',
        'Rock, groundwater or wet ground.',
        'Permit fees.',
      ],
      'permits.h': 'Septic permits',
      permits: [
        { text: 'South Carolina: the Department of Environmental Services (SCDES) has to approve the site and issue a permit before a septic system is installed. Without it, the county will not issue a building permit.', label: 'Read the SCDES septic steps', href: SCDES_SEPTIC },
        { text: 'Georgia: a construction permit from the county health department is needed before a system is installed, and it is issued only if the site inspection is favorable. Repairs, replacements and additions to an existing system must be permitted and inspected too.', label: 'Read the Georgia rules (PDF)', href: GA_SEPTIC_RULES },
      ],
      faqs: [
        ['Who decides if my lot can take a septic system?', 'In South Carolina, SCDES. An inspector evaluates the site, and if a traditional system will not pass, they explain other options. Very wet soil can delay that visit. In Georgia, the county health department inspects the site before it issues a permit.'],
        ['What are signs of a septic problem?', 'Slow drains, sewage backing up, a sewage smell outside, or wet ground over the drain field. Call if you notice any of them.'],
        ['Is a wet yard always the septic system?', 'No. Rainwater and grading can cause it too. That is why the visit looks at the whole yard.'],
      ],
    },
    es: {
      'visit.h': 'Cómo es la visita y el estimado',
      visit: [
        'Llame o mande el formulario. JJ, nuestro asistente virtual con inteligencia artificial, contesta de día y de noche.',
        'Le llamamos para fijar la hora.',
        'Filemon revisa la casa, el patio y la zona del tanque y del campo de drenaje.',
        'Usted recibe un estimado por escrito antes de empezar.',
      ],
      'cost.h': 'Qué influye en el costo',
      cost: [
        'Sistema nuevo, reparación o reemplazo del campo de drenaje.',
        'Lo que permitan el suelo y la forma del terreno.',
        'El tamaño que necesita la casa, normalmente según las recámaras.',
        'Qué tan fácil es que el equipo llegue al lugar.',
        'Roca, agua subterránea o tierra mojada.',
        'El costo de los permisos.',
      ],
      'permits.h': 'Permisos para sistemas sépticos',
      permits: [
        { text: 'Carolina del Sur: el Departamento de Servicios Ambientales (SCDES) debe aprobar el terreno y dar un permiso antes de instalar un sistema séptico. Sin ese permiso, el condado no da el permiso de construcción.', label: 'Ver los pasos de SCDES (en inglés)', href: SCDES_SEPTIC },
        { text: 'Georgia: antes de instalar un sistema se necesita un permiso de construcción del departamento de salud del condado, y solo se da si la inspección del lugar es favorable. Las reparaciones, los reemplazos y las ampliaciones de un sistema existente también necesitan permiso e inspección.', label: 'Ver las reglas de Georgia (PDF en inglés)', href: GA_SEPTIC_RULES },
      ],
      faqs: [
        ['¿Quién decide si mi terreno sirve para un sistema séptico?', 'En Carolina del Sur, SCDES. Un inspector evalúa el lugar y, si un sistema tradicional no pasa, explica otras opciones. Un suelo muy mojado puede atrasar esa visita. En Georgia, el departamento de salud del condado inspecciona el lugar antes de dar un permiso.'],
        ['¿Cuáles son las señales de un problema en el sistema séptico?', 'Desagües lentos, aguas negras que se regresan, mal olor afuera o tierra mojada sobre el campo de drenaje. Llame si nota alguna.'],
        ['¿Un patio mojado siempre es culpa del sistema séptico?', 'No. El agua de lluvia y la nivelación también pueden causarlo. Por eso en la visita se revisa todo el patio.'],
      ],
    },
  },
  drainage: {
    en: {
      'visit.h': 'How a visit and estimate go',
      visit: [
        'Call, or send the estimate form. JJ, our AI assistant, answers day or night.',
        'We call you back to set a time.',
        'Filemon walks the property. Tell him where water sits and how long it stays.',
        'You get a written estimate before any work starts.',
      ],
      'cost.h': 'What affects the cost',
      cost: [
        'How much ground is involved and how much it has to move.',
        'Where the water can go, and how far away that is.',
        'Trees, stumps, old concrete or structures to remove.',
        'Gates, slopes and soft ground that limit equipment.',
        'Buried utilities, rock, and dirt that has to be hauled in or out.',
      ],
      'permits.h': 'Before anyone digs',
      permits: [
        { text: 'South Carolina: file a request with SC811 at least three business days before you start digging. The day you file, weekends and holidays do not count. The service is free.', label: 'Read SC811 for homeowners', href: SC811 },
        { text: 'Georgia: contact Georgia 811 before you dig, and check its site for how much notice it needs.', label: 'Visit Georgia 811', href: GA811 },
        { text: 'South Carolina: clearing, grading, excavation or demolition that disturbs one acre or more of land needs stormwater permit coverage from SCDES. This is the South Carolina rule; in Georgia, ask the county what applies.', label: 'Read the SCDES stormwater page', href: SCDES_STORMWATER },
      ],
      faqs: [
        ['Why does my yard stay wet after rain?', 'Common causes are ground that slopes toward the house or has a low spot, packed or clay soil, and water arriving from higher ground. The fix depends on which one it is.'],
        ['Will a French drain fix it?', 'Sometimes. It needs somewhere lower to send the water. Grading may be the better answer, or part of it. Filemon looks before he recommends one.'],
      ],
    },
    es: {
      'visit.h': 'Cómo es la visita y el estimado',
      visit: [
        'Llame o mande el formulario. JJ, nuestro asistente virtual con inteligencia artificial, contesta de día y de noche.',
        'Le llamamos para fijar la hora.',
        'Filemon recorre la propiedad. Dígale dónde se junta el agua y cuánto tarda en irse.',
        'Usted recibe un estimado por escrito antes de empezar.',
      ],
      'cost.h': 'Qué influye en el costo',
      cost: [
        'Cuánto terreno es y cuánta tierra hay que mover.',
        'A dónde puede salir el agua y qué tan lejos queda.',
        'Árboles, troncos, concreto viejo o construcciones que haya que quitar.',
        'Portones, cuestas y tierra blanda que limiten el equipo.',
        'Líneas enterradas, roca y tierra que haya que traer o sacar.',
      ],
      'permits.h': 'Antes de excavar',
      permits: [
        { text: 'Carolina del Sur: presente su solicitud a SC811 por lo menos tres días hábiles antes de excavar. No cuentan el día en que la presenta, los fines de semana ni los feriados. El servicio es gratis.', label: 'Ver SC811 para propietarios (en inglés)', href: SC811 },
        { text: 'Georgia: avise a Georgia 811 antes de excavar y revise en su sitio con cuánta anticipación.', label: 'Visitar Georgia 811 (en inglés)', href: GA811 },
        { text: 'Carolina del Sur: la limpieza, nivelación, excavación o demolición que remueve la tierra en un acre o más necesita un permiso de aguas pluviales de SCDES. Esta es la regla de Carolina del Sur; en Georgia, pregunte en el condado.', label: 'Ver la página de SCDES (en inglés)', href: SCDES_STORMWATER },
      ],
      faqs: [
        ['¿Por qué mi patio sigue mojado después de llover?', 'Las causas comunes son un terreno inclinado hacia la casa o con una parte baja, tierra compactada o de arcilla, y agua que llega desde un terreno más alto. La solución depende de cuál sea.'],
        ['¿Un dren francés lo arregla?', 'A veces. Necesita un lugar más bajo a donde mandar el agua. La nivelación puede ser mejor, o parte de la solución. Filemon revisa antes de recomendarlo.'],
      ],
    },
  },
  concrete: {
    en: {
      'visit.h': 'How a visit and estimate go',
      visit: [
        'Call, or send the estimate form. JJ, our AI assistant, answers day or night.',
        'We call you back to set a time.',
        'Filemon looks at the space, how water runs across it and how a truck can reach it.',
        'You get a written estimate before any work starts.',
      ],
      'cost.h': 'What affects the cost',
      cost: [
        'Size, shape and thickness.',
        'What it has to carry: people, cars or heavy equipment.',
        'Old concrete to break out and haul away.',
        'How much grading and base the ground needs.',
        'Access for the concrete truck.',
        'Finish, edges and any accents such as brick bands.',
      ],
      'permits.h': 'Driveways, roads and digging',
      permits: [
        { text: 'South Carolina: access to a state-maintained road, a residential driveway included, falls under SCDOT. SCDOT requires an encroachment permit before any work on its right-of-way.', label: 'Read the SCDOT access standards (PDF)', href: SCDOT_ACCESS },
        { text: 'South Carolina: file a request with SC811 at least three business days before you start digging. The day you file, weekends and holidays do not count.', label: 'Read SC811 for homeowners', href: SC811 },
        { text: 'Georgia: contact Georgia 811 before you dig, and ask the county or city about driveway permits.', label: 'Visit Georgia 811', href: GA811 },
      ],
      faqs: [
        ['Why does the ground matter so much?', 'Soft or poorly drained ground under a slab can let it settle or crack. Water and base preparation are part of the conversation before a pour.'],
      ],
    },
    es: {
      'visit.h': 'Cómo es la visita y el estimado',
      visit: [
        'Llame o mande el formulario. JJ, nuestro asistente virtual con inteligencia artificial, contesta de día y de noche.',
        'Le llamamos para fijar la hora.',
        'Filemon revisa el espacio, por dónde corre el agua y por dónde puede llegar el camión.',
        'Usted recibe un estimado por escrito antes de empezar.',
      ],
      'cost.h': 'Qué influye en el costo',
      cost: [
        'Tamaño, forma y grosor.',
        'Lo que debe soportar: personas, carros o equipo pesado.',
        'Concreto viejo que haya que romper y sacar.',
        'Cuánta nivelación y base necesita el terreno.',
        'El acceso para el camión de concreto.',
        'El acabado, las orillas y detalles como franjas de ladrillo.',
      ],
      'permits.h': 'Entradas, caminos y excavación',
      permits: [
        { text: 'Carolina del Sur: el acceso a una carretera estatal, incluida la entrada de una casa, le corresponde a SCDOT. SCDOT exige un permiso de ocupación (encroachment permit) antes de cualquier trabajo en su derecho de vía.', label: 'Ver las normas de acceso de SCDOT (PDF en inglés)', href: SCDOT_ACCESS },
        { text: 'Carolina del Sur: presente su solicitud a SC811 por lo menos tres días hábiles antes de excavar. No cuentan el día en que la presenta, los fines de semana ni los feriados.', label: 'Ver SC811 para propietarios (en inglés)', href: SC811 },
        { text: 'Georgia: avise a Georgia 811 antes de excavar y pregunte en el condado o la ciudad por los permisos para entradas.', label: 'Visitar Georgia 811 (en inglés)', href: GA811 },
      ],
      faqs: [
        ['¿Por qué importa tanto el terreno?', 'Un terreno blando o con mal drenaje debajo de una losa puede hacer que se hunda o se agriete. El agua y la preparación de la base son parte de la conversación antes de colar.'],
      ],
    },
  },
};

// Every Spanish string above is new and unread by a native speaker. The reader empties this list.
export const SERVICE_PENDING_ES = [...Object.keys(details).map((id) => `service-details.${id}.es`), 'services.serviceLabels.es new headings'];
