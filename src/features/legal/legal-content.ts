import type { Locale } from "@veyro/i18n";

import { legalConfig } from "@/config/legal";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type LegalDocument = {
  description: string;
  sections: LegalSection[];
  title: string;
  version: string;
};

const en = {
  cookies: {
    description:
      "How Veyro uses cookies and local device storage that are necessary to provide the service.",
    sections: [
      {
        heading: "1. Scope",
        paragraphs: [
          "This policy explains the strictly necessary cookies and local storage technologies used by Veyro. The current product does not include advertising, behavioural profiling, marketing trackers or non-essential analytics."
        ]
      },
      {
        heading: "2. Cookies",
        paragraphs: [
          "The web application may use cookies to maintain an authenticated Supabase session, protect account access, remember the active event and preserve essential security state. These technologies are required for requested functionality."
        ]
      },
      {
        heading: "3. Local storage and device storage",
        paragraphs: [
          "The web application may store language, theme, sidebar and event-context preferences in browser storage. The mobile application uses secure device storage and an encrypted local database for session material, operational cache, drafts and an offline outbox. Local storage is not a cookie and is described separately for clarity."
        ]
      },
      {
        heading: "4. Retention and control",
        paragraphs: [
          "Session and security storage is removed or rotated when it is no longer required. Private mobile data is purged on logout or account change. Browser controls can clear local data, although doing so may sign the user out or reset preferences."
        ]
      },
      {
        heading: "5. Future technologies",
        paragraphs: [
          "If non-essential analytics, advertising, marketing tracking or other third-party technologies are introduced, consent and consent-management requirements must be reassessed before deployment."
        ]
      },
      {
        heading: "6. Contact",
        paragraphs: [`Questions may be sent to ${legalConfig.privacyEmail}.`]
      }
    ],
    title: "Cookie & Local Storage Policy",
    version: legalConfig.versions.cookies
  },
  driverLocation: {
    description:
      "Clear information for Drivers about precise location use during an active shift.",
    sections: [
      {
        heading: "When location is used",
        paragraphs: [
          "Veyro uses the Driver's precise location only while a work shift is active. Location may continue to be acquired in the background so event operations remain reliable when the app is not open. Tracking starts after the Driver starts a shift and accepts the operating-system permissions, and stops when the shift ends or authorization is withdrawn."
        ]
      },
      {
        heading: "Why it is used",
        paragraphs: [
          "Current location supports assignment, live event coordination, route context and estimated arrival times. An authorized Coordinator for the active event may see the current precise location. Clients receive operational status, ETA and approved Driver or vehicle information, but not exact latitude or longitude."
        ]
      },
      {
        heading: "What Veyro retains",
        paragraphs: [
          "Veyro keeps one current operational location per Driver and event; it does not build a continuous GPS history. A shift may retain its start and end coordinates as part of the work-session record. The current live location is removed after a shift ends successfully. A single pending point may be retained on the device for up to five minutes during a network interruption."
        ]
      },
      {
        heading: "Acknowledgement and permissions",
        paragraphs: [
          "This notice is an information and acknowledgement layer, not a blanket request for consent to all processing. System location permissions remain separate and can be managed in device settings. A materially updated notice may need to be acknowledged again."
        ]
      },
      {
        heading: "More information",
        paragraphs: [
          `See the Privacy Policy or contact ${legalConfig.privacyEmail}.`
        ]
      }
    ],
    title: "Driver Location Information",
    version: legalConfig.versions.driverLocationNotice
  },
  legal: {
    description: "Information about the operator of the Veyro service.",
    sections: [
      {
        heading: "Service identity",
        paragraphs: [
          `VEYRO is the product and brand name used for the Smart Event Mobility platform. The intended legal operator is ${legalConfig.operatorName}.`,
          "Veyro is currently pending incorporation. The legal identity below must be completed and reviewed before commercial production use."
        ],
        bullets: [
          `Operator: ${legalConfig.operatorName}`,
          `Identification number: ${legalConfig.operatorIdentifier}`,
          `Registered address: ${legalConfig.registeredAddress}`,
          `Country: ${legalConfig.country}`,
          `Legal contact: ${legalConfig.legalEmail}`,
          `Privacy contact: ${legalConfig.privacyEmail}`
        ]
      },
      {
        heading: "Intellectual property",
        paragraphs: [
          "The Veyro name, software, interface, documentation and related materials are protected by applicable intellectual-property rules. Access to the service does not transfer ownership of the platform or its brand assets."
        ]
      },
      {
        heading: "External services",
        paragraphs: [
          "The platform may rely on configured infrastructure, mapping, authentication, email and notification providers. Provider use depends on the deployment and is described in the Privacy Policy and applicable contractual materials."
        ]
      },
      {
        heading: "Contact",
        paragraphs: [
          `Legal enquiries may be sent to ${legalConfig.legalEmail}.`
        ]
      }
    ],
    title: "Legal Notice",
    version: legalConfig.versions.legalNotice
  },
  privacy: {
    description:
      "How personal data is processed when organizations use Veyro to coordinate event mobility.",
    sections: [
      {
        heading: "1. Who we are and scope",
        paragraphs: [
          `VEYRO is a B2B event-mobility platform. The intended operator is ${legalConfig.operatorName}, currently pending incorporation. This policy applies to the web and mobile applications and related operational services.`,
          "Depending on the context in which Veyro is provided, the organization operating an event may determine the purposes and means of certain operational processing. Veyro may process that data on the organization's instructions and may act independently for platform security, fraud and abuse prevention, service administration, legal compliance, contractual management and infrastructure operation. The applicable contract and deployment determine the final allocation of responsibilities."
        ]
      },
      {
        heading: "2. Data we process",
        paragraphs: [
          "Account data may include name, email, phone, preferred language, authentication identifiers and security records. Event data includes organization and event membership, role, invitations and event context. Transfer data may include pickup and destination, requested time, passenger reference, passenger and baggage counts, flight information, service notes, assignment, status and approved Driver or vehicle details.",
          "Driver data may include operational status, assigned vehicle, shifts, current transfer, incidents and one current precise location during an active shift. Incident and free-text fields may contain information entered by users; users should avoid unnecessary sensitive personal information. Device data may include an installation identifier, platform, app version, push token, notification preference and limited security or delivery records."
        ]
      },
      {
        heading: "3. Precise Driver location",
        paragraphs: [
          "Precise location is processed only during an active Driver shift for assignment, live coordination, routing context and ETA. Authorized Coordinators for the active event may see the current precise location. Clients do not receive exact coordinates. Veyro stores one current operational location rather than a continuous GPS history and removes that live location after a shift ends successfully. Shift start and end coordinates may remain in the shift record."
        ]
      },
      {
        heading: "4. Purposes and legal bases",
        paragraphs: [
          "Data is processed to create and secure accounts, provide event access, coordinate transfers, assign Drivers and vehicles, calculate routes and ETA, handle incidents, send requested operational communications, maintain auditability, prevent misuse and operate the service. Depending on the deployment, processing may rely on performance of a contract, legitimate interests, compliance with legal obligations or another basis identified by the responsible organization. Precise location is not presented as relying universally on consent; the event operator and applicable agreement must confirm the appropriate basis."
        ]
      },
      {
        heading: "5. Sharing and service providers",
        paragraphs: [
          "Information is shared only with authorized users of the relevant event according to role and operational need. Organizations may receive data for events they operate. Configured providers may support hosting, authentication, maps and routing, geocoding, email, push notifications and app distribution. The active provider set, processing locations and contractual safeguards are subject to the configuration and contractual arrangements applicable to the deployment. Veyro does not sell personal data or use it for advertising tracking."
        ]
      },
      {
        heading: "6. International processing",
        paragraphs: [
          "Providers may process data in more than one country. Production regions, transfer mechanisms and provider agreements must be verified for each commercial deployment before use."
        ]
      },
      {
        heading: "7. Retention",
        paragraphs: [
          "Product defaults retain completed or cancelled transfers, shifts and incidents for 24 months; expired or consumed invitations and terminal notification records for 90 days; command receipts for 30 days; and authentication audit records for 12 months. Disabled stale device installations are removed after 90 days. These defaults are configurable and require contractual and legal review. Live Driver location is removed after successful shift completion, while a pending mobile point expires after five minutes."
        ]
      },
      {
        heading: "8. Security",
        paragraphs: [
          "Veyro uses role- and event-scoped authorization, row-level security, server-side validation, encrypted transport, secure mobile session storage, encrypted mobile operational storage, restricted secrets and audit controls. No system can guarantee absolute security."
        ]
      },
      {
        heading: "9. Your rights and requests",
        paragraphs: [
          `Depending on applicable law, individuals may request access, correction, deletion, restriction, portability or objection. Contact ${legalConfig.privacyEmail}. When Veyro acts for an event organization, the request may be referred to that organization. Identity and scope must be verified, and some operational or legal records may need to be retained or anonymized rather than immediately deleted.`
        ]
      },
      {
        heading: "10. Adults only",
        paragraphs: [
          "Veyro V1 is intended for users aged 18 or older. It does not offer child accounts or collect dates of birth merely to prove age."
        ]
      },
      {
        heading: "11. Changes and contact",
        paragraphs: [
          `Material changes will be published with a new version date. Privacy enquiries may be sent to ${legalConfig.privacyEmail}; legal enquiries to ${legalConfig.legalEmail}.`
        ]
      }
    ],
    title: "Privacy Policy",
    version: legalConfig.versions.privacy
  },
  terms: {
    description:
      "Terms for authorized use of the Veyro event-mobility platform.",
    sections: [
      {
        heading: "1. Service and eligibility",
        paragraphs: [
          "Veyro provides software for organizations to coordinate mobility during events, including transfers, assignments, Driver operations, live status, routing context, incidents and notifications. It is designed as a B2B service, not a consumer transport marketplace. Users must be at least 18 years old and access an event only through authorization granted by the relevant organization."
        ]
      },
      {
        heading: "2. Accounts and authorized access",
        paragraphs: [
          "Users must provide accurate account information, protect their credentials and promptly report suspected misuse. Roles and event memberships define access. Users must not access another person's account, event, transfer, location or operational data."
        ]
      },
      {
        heading: "3. Organization and role responsibilities",
        paragraphs: [
          "Organizations are responsible for authorizing users, configuring events, establishing lawful operational procedures and providing necessary notices or instructions. Coordinators must use operational and personal data only for authorized event purposes. Drivers must follow safe driving practices, use location sharing only as provided during an active shift and keep service status accurate. Clients and passengers must submit accurate service information and avoid unnecessary sensitive data."
        ]
      },
      {
        heading: "4. Operational information",
        paragraphs: [
          "Routes, estimated arrival times, nearby availability and live statuses are operational estimates that can be affected by traffic, connectivity, device permissions, provider availability and event conditions. Veyro does not replace professional transport management, emergency services or safe-driving judgment."
        ]
      },
      {
        heading: "5. Acceptable use",
        paragraphs: [
          "Users must not interfere with the platform, bypass authorization, submit unlawful or harmful content, impersonate others, scrape restricted data, misuse precise location, upload malware or use the service in a way that endangers people or violates applicable law."
        ]
      },
      {
        heading: "6. Intellectual property and third parties",
        paragraphs: [
          "The Veyro software, brand and documentation remain owned by their applicable rights holder. A limited right to use the service is provided for authorized event operations. Third-party infrastructure, map, routing, email, notification and distribution services may be subject to their own terms."
        ]
      },
      {
        heading: "7. Availability, suspension and changes",
        paragraphs: [
          "The service may be updated, interrupted or limited for maintenance, security, provider failure or operational reasons. Access may be suspended when reasonably necessary to protect users, events or the platform, investigate misuse or comply with law. No service-level commitment is created by these terms unless separately agreed in writing."
        ]
      },
      {
        heading: "8. Responsibility and limitations",
        paragraphs: [
          "Each party remains responsible for matters within its control. To the extent permitted by applicable law and the final commercial agreement, remedies and liability should be proportionate to the service, foreseeable harm and the parties' responsibilities. Nothing in these terms excludes liability that cannot lawfully be excluded. Final commercial limitations require legal review after the operator is incorporated."
        ]
      },
      {
        heading: "9. Privacy and termination",
        paragraphs: [
          "The Privacy Policy explains personal-data processing. Event access may end when membership is revoked, an event closes or the relevant agreement ends. Data is then handled under the applicable retention and contractual arrangements."
        ]
      },
      {
        heading: "10. Governing terms and contact",
        paragraphs: [
          `The governing law and jurisdiction remain [GOVERNING LAW AND JURISDICTION] until confirmed in the final commercial terms. Questions may be sent to ${legalConfig.legalEmail}.`
        ]
      }
    ],
    title: "Terms of Service",
    version: legalConfig.versions.terms
  }
} satisfies Record<string, LegalDocument>;

const es: Record<keyof typeof en, LegalDocument> = {
  cookies: {
    ...en.cookies,
    description:
      "Cómo usa Veyro cookies y almacenamiento local necesarios para prestar el servicio.",
    sections: [
      {
        heading: "1. Alcance",
        paragraphs: [
          "Esta política explica las cookies estrictamente necesarias y las tecnologías de almacenamiento local utilizadas por Veyro. El producto actual no incorpora publicidad, perfiles de comportamiento, rastreadores de marketing ni analítica no esencial."
        ]
      },
      {
        heading: "2. Cookies",
        paragraphs: [
          "La aplicación web puede usar cookies para mantener la sesión autenticada de Supabase, proteger el acceso, recordar el evento activo y conservar estado esencial de seguridad. Son necesarias para las funciones solicitadas."
        ]
      },
      {
        heading: "3. Almacenamiento local y del dispositivo",
        paragraphs: [
          "La web puede guardar preferencias de idioma, tema, barra lateral y contexto del evento en el navegador. La app móvil usa almacenamiento seguro y una base local cifrada para sesión, caché operativa, borradores y cola offline. El almacenamiento local no es una cookie."
        ]
      },
      {
        heading: "4. Conservación y control",
        paragraphs: [
          "El estado de sesión y seguridad se elimina o rota cuando deja de ser necesario. Los datos móviles privados se purgan al cerrar sesión o cambiar de cuenta. Borrar datos del navegador puede cerrar la sesión o restablecer preferencias."
        ]
      },
      {
        heading: "5. Tecnologías futuras",
        paragraphs: [
          "Si se añaden analítica no esencial, publicidad, marketing u otras tecnologías de terceros, deberán reevaluarse los requisitos de consentimiento y CMP antes del despliegue."
        ]
      },
      {
        heading: "6. Contacto",
        paragraphs: [`Consultas: ${legalConfig.privacyEmail}.`]
      }
    ],
    title: "Política de cookies y almacenamiento local"
  },
  driverLocation: {
    ...en.driverLocation,
    description:
      "Información clara para Drivers sobre el uso de ubicación precisa durante un turno activo.",
    sections: [
      {
        heading: "Cuándo se usa la ubicación",
        paragraphs: [
          "Veyro usa la ubicación precisa del Driver solo mientras existe un turno activo. Puede seguir obteniéndola en segundo plano para mantener las operaciones cuando la app no está abierta. Empieza tras iniciar turno y conceder los permisos del sistema, y termina al finalizar el turno o retirarse la autorización."
        ]
      },
      {
        heading: "Para qué se usa",
        paragraphs: [
          "La ubicación actual sirve para asignación, coordinación en vivo, contexto de ruta y ETA. Un Coordinator autorizado del evento activo puede verla. Los Clients reciben estado, ETA e información aprobada de Driver o vehículo, pero no latitud ni longitud exactas."
        ]
      },
      {
        heading: "Qué conserva Veyro",
        paragraphs: [
          "Veyro mantiene una ubicación operacional actual por Driver y evento; no crea un historial GPS continuo. El turno puede conservar coordenadas de inicio y fin. La ubicación en vivo se elimina al terminar correctamente. Un único punto pendiente puede permanecer hasta cinco minutos durante un corte de red."
        ]
      },
      {
        heading: "Reconocimiento y permisos",
        paragraphs: [
          "Este aviso es una capa de información y reconocimiento, no una solicitud general de consentimiento. Los permisos del sistema son independientes. Un cambio material del aviso puede requerir un nuevo reconocimiento."
        ]
      },
      {
        heading: "Más información",
        paragraphs: [
          `Consulta la Política de privacidad o escribe a ${legalConfig.privacyEmail}.`
        ]
      }
    ],
    title: "Información de ubicación para Drivers"
  },
  legal: {
    ...en.legal,
    description: "Información sobre el futuro operador del servicio Veyro.",
    sections: [
      {
        heading: "Identidad del servicio",
        paragraphs: [
          `VEYRO es la marca y nombre de producto de la plataforma Smart Event Mobility. El operador legal previsto es ${legalConfig.operatorName}.`,
          "Veyro está pendiente de constitución. La identidad siguiente debe completarse y revisarse antes del uso comercial en producción."
        ],
        bullets: [
          `Operador: ${legalConfig.operatorName}`,
          `Identificador: ${legalConfig.operatorIdentifier}`,
          `Domicilio: ${legalConfig.registeredAddress}`,
          `País: ${legalConfig.country}`,
          `Contacto legal: ${legalConfig.legalEmail}`,
          `Contacto de privacidad: ${legalConfig.privacyEmail}`
        ]
      },
      {
        heading: "Propiedad intelectual",
        paragraphs: [
          "El nombre Veyro, el software, la interfaz, la documentación y los materiales relacionados están protegidos. El acceso no transfiere la titularidad de la plataforma ni de sus activos de marca."
        ]
      },
      {
        heading: "Servicios externos",
        paragraphs: [
          "La plataforma puede apoyarse en proveedores configurados de infraestructura, mapas, autenticación, correo y notificaciones. Su uso depende del despliegue y se describe en la Política de privacidad y los acuerdos aplicables."
        ]
      },
      {
        heading: "Contacto",
        paragraphs: [`Consultas legales: ${legalConfig.legalEmail}.`]
      }
    ],
    title: "Aviso legal"
  },
  privacy: {
    ...en.privacy,
    description:
      "Cómo se tratan datos personales cuando organizaciones usan Veyro para coordinar movilidad en eventos.",
    sections: [
      {
        heading: "1. Quiénes somos y alcance",
        paragraphs: [
          `VEYRO es una plataforma B2B de movilidad para eventos. El operador previsto es ${legalConfig.operatorName}, pendiente de constitución. Esta política se aplica a las aplicaciones web y móvil y sus servicios operacionales.`,
          "Según el contexto, la organización que opera un evento puede determinar fines y medios de determinados tratamientos. Veyro puede tratar esos datos siguiendo sus instrucciones y actuar de forma independiente para seguridad, prevención de abuso, administración, cumplimiento, gestión contractual e infraestructura. El contrato y despliegue aplicables determinan el reparto final de responsabilidades."
        ]
      },
      {
        heading: "2. Datos tratados",
        paragraphs: [
          "Los datos pueden incluir cuenta, contacto, idioma, autenticación y seguridad; pertenencia, rol e invitaciones de evento; y datos de transfers como origen, destino, hora, pasajero, equipaje, vuelo, notas, asignación y estado.",
          "Para Drivers pueden incluir estado, vehículo, turnos, servicio actual, incidencias y una ubicación precisa actual durante el turno. También pueden tratarse identificador de instalación, plataforma, versión, token push, preferencias y registros limitados de entrega o seguridad. Evita incluir datos sensibles innecesarios en campos libres."
        ]
      },
      {
        heading: "3. Ubicación precisa del Driver",
        paragraphs: [
          "Solo se trata durante un turno activo para asignación, coordinación, ruta y ETA. Coordinators autorizados pueden ver la ubicación actual; Clients no reciben coordenadas exactas. Se mantiene una ubicación actual, no un historial GPS continuo, y se elimina al terminar correctamente. El turno puede conservar coordenadas de inicio y fin."
        ]
      },
      {
        heading: "4. Finalidades y bases jurídicas",
        paragraphs: [
          "Los datos se usan para cuentas seguras, acceso a eventos, transfers, asignación, rutas, ETA, incidencias, comunicaciones operacionales, trazabilidad, prevención de abuso y operación. Según el despliegue, la base puede ser contrato, interés legítimo, obligación legal u otra determinada por la organización responsable. La ubicación no se presenta universalmente como basada en consentimiento."
        ]
      },
      {
        heading: "5. Compartición y proveedores",
        paragraphs: [
          "La información se comparte con usuarios autorizados del evento según rol y necesidad. Proveedores configurados pueden apoyar hosting, autenticación, mapas, geocoding, email, push y distribución. El conjunto activo, regiones y salvaguardas dependen de la configuración y acuerdos del despliegue. Veyro no vende datos ni realiza tracking publicitario."
        ]
      },
      {
        heading: "6. Tratamiento internacional",
        paragraphs: [
          "Los proveedores pueden tratar datos en varios países. Regiones, mecanismos y acuerdos deben verificarse para cada despliegue comercial."
        ]
      },
      {
        heading: "7. Conservación",
        paragraphs: [
          "Los defaults de producto son 24 meses para transfers terminales, turnos e incidencias; 90 días para invitaciones y notificaciones terminales; 30 días para recibos de comandos; 12 meses para auditoría de auth; y 90 días para instalaciones deshabilitadas inactivas. Son configurables y requieren revisión. La ubicación en vivo se elimina al terminar turno y el punto móvil pendiente caduca en cinco minutos."
        ]
      },
      {
        heading: "8. Seguridad",
        paragraphs: [
          "Veyro utiliza autorización por rol y evento, RLS, validación server-side, transporte cifrado, almacenamiento móvil seguro y cifrado, secretos restringidos y controles de auditoría. Ningún sistema garantiza seguridad absoluta."
        ]
      },
      {
        heading: "9. Derechos y solicitudes",
        paragraphs: [
          `Según la ley aplicable, se puede solicitar acceso, rectificación, supresión, limitación, portabilidad u oposición en ${legalConfig.privacyEmail}. Si Veyro actúa para una organización, la solicitud puede remitirse a ella. Deben verificarse identidad y alcance y ciertos registros pueden conservarse o anonimizarse.`
        ]
      },
      {
        heading: "10. Solo adultos",
        paragraphs: [
          "Veyro V1 está dirigido a personas de 18 años o más. No ofrece cuentas infantiles ni recoge fecha de nacimiento solo para probar edad."
        ]
      },
      {
        heading: "11. Cambios y contacto",
        paragraphs: [
          `Los cambios materiales se publicarán con nueva versión. Privacidad: ${legalConfig.privacyEmail}. Legal: ${legalConfig.legalEmail}.`
        ]
      }
    ],
    title: "Política de privacidad"
  },
  terms: {
    ...en.terms,
    description:
      "Condiciones de uso autorizado de la plataforma de movilidad para eventos Veyro.",
    sections: [
      {
        heading: "1. Servicio y elegibilidad",
        paragraphs: [
          "Veyro ofrece software para que organizaciones coordinen movilidad en eventos. Es un servicio B2B, no un marketplace de transporte de consumo. Los usuarios deben tener 18 años y acceder solo mediante autorización de la organización."
        ]
      },
      {
        heading: "2. Cuentas y acceso",
        paragraphs: [
          "Debes aportar información correcta, proteger credenciales y comunicar usos sospechosos. Roles y membresías delimitan el acceso. No puedes acceder a cuentas, eventos, transfers, ubicaciones o datos de terceros."
        ]
      },
      {
        heading: "3. Responsabilidades",
        paragraphs: [
          "Las organizaciones autorizan usuarios y establecen procedimientos y bases lícitas. Coordinators usan datos solo con fines autorizados. Drivers mantienen estados correctos, comparten ubicación solo mediante el turno y conducen con seguridad. Clients aportan información correcta y evitan datos sensibles innecesarios."
        ]
      },
      {
        heading: "4. Información operacional",
        paragraphs: [
          "Rutas, ETA, disponibilidad y estados son estimaciones afectadas por tráfico, conectividad, permisos, proveedores y condiciones del evento. Veyro no sustituye la gestión profesional, emergencias ni el criterio de conducción segura."
        ]
      },
      {
        heading: "5. Uso aceptable",
        paragraphs: [
          "No puedes interferir con la plataforma, eludir autorización, suplantar, extraer datos restringidos, abusar de ubicación precisa, introducir malware ni usar el servicio de forma ilegal o peligrosa."
        ]
      },
      {
        heading: "6. Propiedad y terceros",
        paragraphs: [
          "El software, marca y documentación conservan su titularidad. Solo se concede uso limitado para operaciones autorizadas. Los proveedores pueden aplicar sus propios términos."
        ]
      },
      {
        heading: "7. Disponibilidad y suspensión",
        paragraphs: [
          "El servicio puede actualizarse o interrumpirse por mantenimiento, seguridad, proveedores u operación. El acceso puede suspenderse razonablemente para proteger usuarios o cumplir la ley. No existe SLA salvo acuerdo escrito separado."
        ]
      },
      {
        heading: "8. Responsabilidad",
        paragraphs: [
          "Cada parte responde de lo que controla. En la medida legalmente permitida y según el acuerdo final, los remedios y responsabilidad deben ser proporcionales al servicio, daño previsible y responsabilidades. Nada excluye responsabilidad no excluible. Las limitaciones comerciales requieren revisión legal tras la constitución."
        ]
      },
      {
        heading: "9. Privacidad y terminación",
        paragraphs: [
          "La Política de privacidad explica el tratamiento. El acceso termina al revocarse membresía, cerrarse evento o finalizar el acuerdo. Los datos siguen la retención y acuerdos aplicables."
        ]
      },
      {
        heading: "10. Ley y contacto",
        paragraphs: [
          `La ley y jurisdicción quedan como [GOVERNING LAW AND JURISDICTION] hasta confirmación. Contacto: ${legalConfig.legalEmail}.`
        ]
      }
    ],
    title: "Términos de servicio"
  }
};

export function getLegalDocuments(locale: Locale) {
  return locale === "es" ? es : en;
}
