# Arquitectura maestra de la aplicación móvil de Veyro

> Estado: propuesta arquitectónica para implementación posterior
>
> Fecha de auditoría: 22 de julio de 2026
>
> Repositorio analizado: `RubenCastanoGomez/Veyro`
>
> Aplicación web: producto funcional y fuente de verdad actual
>
> Alcance de este documento: una única app iOS/Android para `driver`, `client` y `coordinator`

## 1. Propósito y reglas de producto

Este documento define la arquitectura técnica y funcional con la que debe construirse la aplicación móvil de Veyro. No describe un backend nuevo ni una reimplementación aislada: la app será una nueva interfaz sobre el sistema central existente.

La web actual no se considera un prototipo. Su base de datos, estados, permisos, procesos operativos, asignación automática, geocodificación, routing, emails y reglas de negocio son la referencia funcional. Cuando web y móvil presenten el mismo concepto, ambos deben depender del mismo contrato de dominio y de la misma protección server-side.

Principios obligatorios:

1. Una sola identidad por usuario mediante Supabase Auth.
2. Una sola base de datos y un único historial operacional.
3. `event_id` y el rol de la membresía activa delimitan cualquier operación.
4. La UI nunca es una frontera de seguridad; RLS, RPC y servicios server-side vuelven a validar.
5. Las operaciones críticas no se duplican en React Native.
6. Las credenciales privadas nunca forman parte del bundle móvil.
7. Las capacidades actuales se distinguen de las propuestas futuras.
8. El coordinador móvil es una consola operativa ligera, no una copia del escritorio.
9. La app del driver prioriza seguridad, continuidad y bajo consumo durante el turno.
10. Las decisiones nativas se encapsulan para no bloquear una evolución posterior a CarPlay.

### 1.1 No objetivos de la primera versión móvil

- Sustituir la web del coordinador para configuración avanzada, altas masivas, métricas completas o administración.
- Crear otra base de datos, otro sistema de usuarios o otro assignment engine.
- Guardar un historial continuo de posiciones. `driver_locations` conserva solo la posición actual.
- Añadir una API de vuelos real.
- Implementar navegación turn-by-turn propia o mapas offline completos.
- Exponer ubicaciones exactas de drivers no asignados a clientes.
- Implementar CarPlay antes de estabilizar la app principal.

## 2. Auditoría del sistema actual

### 2.1 Stack y estructura observados

| Área         | Implementación actual                                          | Fuente concreta                                                                    |
| ------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Web          | Next.js 16 App Router, React 19, TypeScript 6                  | `package.json`, `app/`                                                             |
| UI           | Tailwind CSS 4, tokens CSS, componentes propios Liquid Glass   | `app/globals.css`, `src/components/ui/`                                            |
| Formularios  | React Hook Form + Zod                                          | `package.json`, `src/lib/validation/`                                              |
| Backend      | Next Server Actions, Route Handlers, RPC PostgreSQL            | `src/features/**/actions.ts`, `app/api/`, migraciones                              |
| Identidad    | Supabase Auth y `profiles`                                     | `src/features/auth/`, `src/lib/supabase/`                                          |
| Autorización | membresías por evento + RLS + validación server-side           | `event_memberships`, `src/features/event-context/`, migraciones                    |
| Datos        | Supabase PostgreSQL                                            | `supabase/migrations/`, `src/types/database.ts`                                    |
| Realtime     | Supabase Postgres Changes                                      | `src/components/realtime-refresh.tsx`                                              |
| Routing      | `RoutingProvider`: TomTom con tráfico y fallback Haversine     | `src/features/operations/routing-provider-server.ts`, `src/lib/assignment-engine/` |
| Geocoding    | abstracción con Photon, Nominatim autohospedado o Google       | `src/features/geocoding/`                                                          |
| Mapas web    | tiles OSM/Esri/CARTO y motor propio de interacción             | `src/features/operations/map-provider.ts`, componentes de mapa                     |
| Email        | adaptador Gmail SMTP/Resend con fallback de estado             | `src/features/email/service.ts`                                                    |
| i18n         | diccionarios JSON EN/ES y helpers propios                      | `messages/`, `src/i18n/`                                                           |
| Testing      | Vitest, tests de dominio, seguridad, integración y UI estática | `tests/`, `vitest.config.ts`                                                       |

El repositorio ya contiene `pnpm-workspace.yaml`, aunque todavía funciona como una única aplicación Next en la raíz y no define paquetes compartidos. Esto permite una transición gradual a workspace sin mover la web de inmediato.

### 2.2 Roles, evento activo y autorización

Los roles reales son `client`, `driver` y `coordinator` (`src/types/domain.ts`). Un mismo usuario puede tener distinta función por evento. La autoridad para resolverla es `event_memberships`, no el rol global de `profiles`.

En web, `src/features/event-context/server.ts` guarda `veyro_active_event_id` en una cookie HTTP-only y `getCurrentProfile()` combina perfil, membresías y evento. Una app nativa no comparte ese contenedor de cookies de Next: deberá guardar localmente el identificador seleccionado y enviarlo explícitamente, mientras servidor/RLS vuelven a comprobar una membresía `active`.

Reglas existentes que deben conservarse:

- solo eventos con estado `active` y membresía activa son seleccionables;
- la ruta inicial depende del rol en el evento;
- no se confía en `event_id`, `driver_id` o `client_id` aportados por la UI;
- las acciones del driver resuelven su registro por `auth.uid()`;
- clientes solo leen sus transfers;
- drivers solo leen transfers asignados;
- coordinadores operan dentro de los eventos coordinados.

### 2.3 Modelo de datos actual

Tablas de dominio observadas:

| Tabla                          | Responsabilidad móvil                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `organizations`                | agrupación superior; normalmente solo lectura contextual                                   |
| `profiles`                     | identidad de aplicación vinculada a `auth.users`                                           |
| `events`                       | contexto operativo, zona horaria y vigencia                                                |
| `event_memberships`            | rol y autorización por evento                                                              |
| `event_locations`              | puntos geocodificados, dirección, coordenadas e instrucciones                              |
| `vehicles`                     | capacidad, estado y driver actual                                                          |
| `drivers`                      | proyección operacional actual del driver                                                   |
| `driver_shifts`                | sesiones reales de trabajo e histórico de duración                                         |
| `driver_vehicle_assignments`   | relación histórica/operativa driver-vehículo                                               |
| `driver_locations`             | una única posición actual por `event_id + driver_id`                                       |
| `transfers`                    | solicitud, capacidad, flight data, estado, asignación, routing, rechazo, llegada y `notes` |
| `transfer_events`              | auditoría de cambios del ciclo de vida                                                     |
| `transfer_assignment_attempts` | explicación de candidatos/rechazos del motor                                               |
| `incidents`                    | incidencias, estado y resolución                                                           |
| `event_invitations`            | invitaciones de drivers y entrega por email                                                |
| `event_access_links`           | acceso/registro del cliente por evento                                                     |
| `auth_audit_logs`              | auditoría de autenticación e invitaciones                                                  |

`src/types/database.ts` es el reflejo TypeScript manual del esquema y `src/types/domain.ts` concentra enums de aplicación. Antes de iniciar móvil debe automatizarse o verificarse en CI la regeneración de tipos para evitar divergencias.

### 2.4 Estados existentes

**Driver:** `off_shift`, `available`, `standby`, `reserved`, `en_route_to_pickup`, `waiting`, `transporting`, `break`, `incident`, `offline`.

**Turno:** `active`, `completed`, `cancelled`.

**Transfer:** `requested`, `assigning`, `assigned`, `confirmed`, `driver_en_route`, `driver_arrived`, `passenger_on_board`, `in_progress`, `completed`, `cancelled`, `rejected`, `needs_attention`, `no_show`.

**Incidencia:** `open`, `under_review`, `resolved`, `dismissed`.

La transición operativa del driver está protegida por `driver_update_transfer_status`; la secuencia principal existente es:

```mermaid
stateDiagram-v2
    [*] --> requested
    requested --> assigning
    assigning --> assigned: candidato confirmado
    assigning --> needs_attention: sin candidato seguro
    needs_attention --> assigned: resolución operativa
    needs_attention --> rejected: rechazo coordinador
    assigned --> confirmed: driver confirma
    confirmed --> driver_en_route
    driver_en_route --> driver_arrived
    driver_arrived --> passenger_on_board
    passenger_on_board --> completed
    passenger_on_board --> in_progress
    in_progress --> completed
    requested --> cancelled
    assigned --> cancelled
    completed --> [*]
    rejected --> [*]
    cancelled --> [*]
```

No se deben codificar transiciones alternativas en móvil. La app presenta las acciones devueltas por el servidor y ejecuta RPC/API idempotentes.

### 2.5 Flujos web actuales que la app reutilizará

- Auth: login, registro, recuperación, confirmación e invitaciones en `src/features/auth/` y `src/features/invitations/`.
- Event context: `src/features/event-context/`.
- Operaciones: consultas y acciones en `src/features/operations/`.
- Assignment engine: lógica pura y orquestación en `src/lib/assignment-engine/` y `automatic-assignment.ts`.
- Turnos: RPC `start_driver_shift` y `end_driver_shift`, con índice parcial de un turno activo.
- Ubicación actual: upsert de `driver_locations` con restricción única por evento y driver.
- Llegada al pickup: RPC/transición + notificación idempotente en `driver-arrival.ts`.
- Rechazo: operación coordinador + email/estado de entrega en `transfer-rejection.ts`.
- Notas: cliente/coordinador editan con límites y auditoría; driver asignado lee.
- Live map: drivers con turno activo, estado operativo elegible y ubicación reciente; la ruta seleccionada se obtiene server-side.
- Cliente live: conteo agregado cercano y ETA server-side, sin exponer el conjunto de drivers.

Superficies web actuales que sirven de referencia funcional, no de layout móvil:

| Rol         | Rutas principales existentes                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public/Auth | `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite/[token]`, `/join/[token]`, `/select-event`                                         |
| Client      | `/client/dashboard`, `/client/active`, `/client/history`, `/client/transfers/new`, `/client/transfers/[transferId]`                                           |
| Driver      | `/driver/dashboard`, `/driver/transfers`                                                                                                                      |
| Coordinator | `/coordinator/dashboard`, `/operations`, `/live-map`, `/transfers`, `/drivers`, `/vehicles`, `/locations`, `/alerts`, `/incidents`, `/metrics` y sus detalles |
| API actual  | `/api/geocoding/search`, `/api/geocoding/reverse`, `/api/routing/driver-route`, `/api/client/transfers/[transferId]/live-status`                              |

### 2.6 Realtime y notificaciones actuales

`RealtimeRefresh` escucha `transfers`, `driver_locations`, `driver_shifts` e `incidents` y refresca rutas web con debounce. La app móvil deberá actualizar la caché por entidad, no recargar una página completa.

No existe todavía infraestructura push ni tabla de tokens de dispositivo. Sí existe entrega de email para invitaciones, rechazo y llegada del driver, con estados idempotentes en `transfers`. Push será un canal adicional, no un reemplazo de las garantías operativas ni de Realtime.

### 2.7 Deuda técnica que afecta a móvil

| Hallazgo real                                                                                                                  | Riesgo                                                                      | Tratamiento previo o durante la fase indicada                                             |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Las Server Actions dependen de cookies Next para evento activo                                                                 | la app nativa no puede invocarlas de forma estable                          | crear BFF móvil versionado con Bearer JWT y `eventId` validado                            |
| `updateDriverLocationAction` hace upsert seguro por usuario/evento, pero la policy `is_driver_for_event` no exige turno activo | un cliente móvil modificado podría seguir enviando ubicación fuera de turno | crear RPC específica de current location que compruebe turno activo, frescura e identidad |
| El rate limit actual es en memoria del proceso                                                                                 | no es global en despliegues con varias instancias                           | mover límites sensibles a Redis/Upstash o función PostgreSQL antes de escalar             |
| `RealtimeRefresh` es una estrategia de página web                                                                              | consumo e invalidación pobres en móvil                                      | caché normalizada + patches de Realtime + refetch al reconectar                           |
| No hay push tokens, preferencias ni outbox                                                                                     | notificaciones móviles imposibles                                           | añadir esquema mínimo y worker server-side en Fase 1                                      |
| Cliente no puede leer `driver_locations` y no siempre puede resolver el vehículo por RLS                                       | abrir RLS filtraría datos internos                                          | entregar DTO seguro desde BFF; no ampliar lectura global                                  |
| UI y lógica server-side conviven en `src/features/operations`                                                                  | no todo es portable a React Native                                          | extraer solo módulos puros; no importar `server-only`, Next o DOM                         |
| La web usa tiles abiertos directamente                                                                                         | términos/costes y SDKs móviles son distintos                                | desacoplar `MapDisplayProvider` de `RoutingProvider`                                      |
| `driver_locations` no es histórico                                                                                             | no permite reconstruir rutas recorridas                                     | mantenerlo deliberadamente; diseñar histórico separado solo si producto lo aprueba        |
| Cambios de hora propuestos/aceptados no forman hoy un flujo completo                                                           | no debe presentarse como feature existente                                  | dejar extensión futura con estado/contrato explícitos                                     |

## 3. Arquitectura recomendada

### 3.1 Decisión general

Construir una aplicación React Native con Expo y TypeScript dentro del mismo repositorio, usando una arquitectura híbrida de datos:

- Supabase directo para Auth, lecturas autorizadas por RLS, Realtime y RPCs diseñadas para cliente.
- API móvil versionada (`/api/mobile/v1`) para operaciones privilegiadas, agregados privados, secretos de proveedores, emails/push y procesos que hoy son Server Actions.
- Paquetes runtime-neutral compartidos para tipos, validación, i18n y reglas puras.
- TanStack Query como caché remota y coordinador de sincronización.
- SQLite cifrado como cache/offline outbox; SecureStore guarda únicamente secretos pequeños y la clave de cifrado.

```mermaid
flowchart LR
    subgraph Clients[Interfaces Veyro]
        Web[Web Next.js]
        Mobile[App Expo iOS/Android]
    end

    subgraph Shared[Paquetes compartidos]
        Domain[domain + enums]
        Validation[validation]
        I18n[i18n]
        Contracts[API contracts]
    end

    subgraph Backend[Sistema central existente]
        BFF[Next Route Handlers /api/mobile/v1]
        Auth[Supabase Auth]
        Data[Supabase Data API + RLS]
        RT[Supabase Realtime]
        RPC[RPC PostgreSQL]
        Workers[Workers email + push]
    end

    subgraph Providers[Proveedores externos]
        TomTom[TomTom Routing]
        Geo[GeocodingProvider]
        Push[Expo Push / APNs / FCM]
        Mail[Gmail / Resend]
    end

    Web --> BFF
    Web --> Data
    Mobile --> Auth
    Mobile --> Data
    Mobile --> RT
    Mobile --> RPC
    Mobile --> BFF
    BFF --> Data
    BFF --> RPC
    BFF --> TomTom
    BFF --> Geo
    BFF --> Workers
    Workers --> Push
    Workers --> Mail
    Shared --> Web
    Shared --> Mobile
```

### 3.2 Monorepo frente a proyecto separado

| Opción                                                           | Ventajas                                                              | Inconvenientes                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Proyecto separado                                                | aislamiento de toolchain y releases                                   | tipos/esquemas divergen, cambios coordinados difíciles, duplicación de CI y reglas |
| Monorepo con web movida a `apps/web` desde el primer día         | estructura final limpia                                               | cambio de rutas/deploy de alto riesgo antes de aportar valor móvil                 |
| Monorepo gradual, web permanece en raíz y móvil en `apps/mobile` | mínimo riesgo, commits atómicos, paquetes compartidos desde el inicio | estructura temporal menos simétrica                                                |

**Recomendación:** monorepo gradual. Extender `pnpm-workspace.yaml`, conservar Next en raíz durante las fases 0-2 y añadir `apps/mobile` y `packages/*`. Mover la web a `apps/web` solo en una tarea posterior independiente y después de validar despliegue, aliases y CI.

Estructura objetivo inicial:

```text
Veyro/
├── app/                         # web Next existente, sin mover al inicio
├── src/                         # web existente
├── apps/
│   └── mobile/
│       ├── app/                 # Expo Router
│       ├── src/
│       │   ├── components/
│       │   ├── features/
│       │   ├── services/
│       │   ├── storage/
│       │   └── theme/
│       ├── app.config.ts
│       └── eas.json
├── packages/
│   ├── domain/                  # enums, DTOs, helpers puros
│   ├── validation/              # esquemas Zod runtime-neutral
│   ├── i18n/                    # diccionarios y claves compartidas
│   ├── api-contracts/           # request/response de /api/mobile/v1
│   └── test-utils/              # factories puras, sin secretos
├── messages/
├── supabase/
└── tests/
```

### 3.3 Qué se comparte y qué no

| Candidato                                      | Compartir         | Condición                                                                       |
| ---------------------------------------------- | ----------------- | ------------------------------------------------------------------------------- |
| `src/types/domain.ts`                          | sí                | mover a `packages/domain` con reexports temporales para web                     |
| `src/types/database.ts`                        | sí                | paquete generado, solo tipos; no cliente Supabase singleton                     |
| Zod de `src/lib/validation/`                   | parcialmente      | separar mensajes/inputs de dependencias Next/FormData                           |
| `src/lib/assignment-engine/`                   | sí, módulos puros | la app no ejecuta la asignación; puede reutilizar tipos/helpers de presentación |
| `live-route-shared.ts`, `transfer-*-shared.ts` | sí                | eliminar aliases exclusivos si fuera necesario                                  |
| `messages/en.json`, `messages/es.json`         | sí                | claves comunes en paquete; nuevas claves `mobile.*` junto a ellas               |
| componentes React web                          | no                | React DOM/Tailwind no son React Native                                          |
| tokens visuales                                | conceptualmente   | exportar colores, spacing y radios; implementar componentes nativos             |
| Server Actions                                 | no                | exponer casos de uso mediante API/RPC reutilizando servicios server-side        |
| clientes Supabase web                          | no                | crear cliente móvil con storage y lifecycle nativos                             |
| mapas web y tiles                              | no                | contrato común de puntos/rutas; renderer móvil propio                           |

## 4. Stack móvil propuesto

La selección se basa en la documentación oficial consultada el 22 de julio de 2026. Las versiones exactas deben fijarse al crear el proyecto y actualizarse mediante una ADR si cambia la estable vigente.

| Necesidad          | Elección                                                             | Motivo                                                                        |
| ------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Runtime            | Expo SDK 57 estable, RN 0.86, React 19.2, Node >=22.13               | estable actual, compatible con el stack React moderno de la web               |
| Navegación         | Expo Router estable                                                  | file-based routing, deep links y layouts por rol; no usar APIs experimentales |
| Builds             | EAS Development Build desde el primer sprint                         | push, background location y SQLCipher no funcionan plenamente en Expo Go      |
| Datos remotos      | `@tanstack/react-query`                                              | cache, invalidación, retries, persistencia y optimistic updates controlados   |
| Estado de sesión   | Supabase Auth + context reducido                                     | sesión/evento/rol no justifican un store global genérico                      |
| Estado UI complejo | estado local; Zustand solo tras necesidad demostrada                 | evita dos fuentes de verdad y dependencia anticipada                          |
| Formularios        | React Hook Form + Zod compartido                                     | alineado con la web y validación idéntica                                     |
| Persistencia       | `expo-sqlite` con SQLCipher                                          | cache y outbox estructurados y cifrados; requiere development build/prebuild  |
| Secretos pequeños  | `expo-secure-store`                                                  | clave de cifrado y material de sesión pequeño; no almacenar datasets          |
| Supabase           | `@supabase/supabase-js` móvil                                        | Auth/Data/Realtime oficiales con `processLock` y lifecycle `AppState`         |
| Mapas              | MapLibre Native detrás de `MapDisplayProvider`                       | renderer abierto, markers/polylines y ausencia de API key de plataforma       |
| Ubicación          | `expo-location` + `expo-task-manager`                                | foreground/background con config plugin y task top-level                      |
| Push               | `expo-notifications`; Expo Push Service inicialmente                 | API unificada, migrable a FCM/APNs directos sin cambiar contratos de dominio  |
| Deep links         | Expo Router + `expo-linking` + Universal/App Links                   | auth, invitaciones y destinos desde push                                      |
| Tema               | `useColorScheme` + tokens compartidos                                | sistema, claro/oscuro manual y accesibilidad                                  |
| Idioma             | paquete i18n propio compartido + `expo-localization`                 | conserva EN/ES y añade locale nativo                                          |
| Errores            | Sentry para Expo, con scrub de PII                                   | crashes, performance y releases; validar DPA antes de producción              |
| Analítica          | eventos first-party mínimos; proveedor solo tras revisión legal      | operaciones y privacidad primero; no registrar coordenadas/notes              |
| Unit/component     | Vitest para paquetes; Jest + React Native Testing Library en app     | mantiene tests puros y prueba render nativo                                   |
| E2E                | Maestro como base; Detox solo si aparecen casos nativos no cubiertos | flujos legibles multi-plataforma con menor coste inicial                      |

MapLibre no sustituye al `RoutingProvider`: el primero dibuja el mapa y el segundo calcula rutas y ETA en servidor. La base inicial usa el estilo Liberty de OpenFreeMap, sin API key, sobre datos OpenStreetMap. El adapter permite sustituir la instancia pública por tiles propios sin tocar dominio.

## 5. Arquitectura funcional por rol

### 5.1 Driver

Flujo principal:

1. Restaurar sesión o iniciar login.
2. Resolver membresías activas y seleccionar evento si hay más de uno.
3. Ver estado `off_shift`, vehículo asociado y permisos requeridos.
4. Iniciar turno mediante `start_driver_shift` idempotente.
5. Solicitar foreground location y, después de una explicación visible, background location.
6. Activar tracking y mostrar indicador persistente.
7. Recibir assignment/realtime/push y abrir el servicio actual.
8. Confirmar, iniciar ruta, marcar llegada, pasajero a bordo y completar mediante las transiciones server-side.
9. Consultar próximos servicios, flight data, capacidad, contacto permitido y `notes`.
10. Reportar y seguir incidencias.
11. Terminar turno; el RPC bloquea si existe transfer activo.
12. Detener task de ubicación, cerrar turno y desaparecer del Live Map/nearby/assignment sin borrar la última posición.

La navegación externa se abre mediante URLs de Apple Maps, Google Maps o Waze. Veyro muestra ruta/ETA, pero no promete navegación turn-by-turn propia en la primera versión.

### 5.2 Client

La home prioriza: transfer actual, estado legible, hora, conductor asignado, vehículo seguro cuando corresponda, ETA y próxima acción. El cliente puede solicitar, ver, cancelar conforme a estado y editar `notes` en los estados permitidos por `canClientEditTransferNotes`.

El conteo de drivers cercanos sigue siendo agregado y server-side. La ubicación del driver no se consulta directamente. Una futura visualización aproximada del driver asignado requerirá un DTO con precisión reducida, frecuencia limitada, consentimiento y revisión de privacidad; no forma parte del contrato actual.

Los datos de matrícula/modelo tampoco deben obtenerse abriendo RLS sobre `vehicles`: el BFF devuelve únicamente los campos aprobados del vehículo asignado al transfer propio.

### 5.3 Coordinator

La app móvil ofrece:

- resumen del evento activo;
- transfers activos, pendientes y `needs_attention`;
- drivers en turno y estados derivados;
- incidencias abiertas;
- detalle rápido y acciones ya permitidas por backend;
- edición de notas;
- rechazo de atención y asignación/reasignación rápida cuando el contrato lo permita;
- Live Map simplificado.

Continúan en web: creación/configuración avanzada de eventos, gestión masiva, métricas completas, edición compleja de ubicaciones/vehículos y administración.

#### Estado derivado “qué está haciendo”

No se añade una columna manual. Se deriva con prioridad:

1. sin turno activo -> `Fuera de turno`;
2. ubicación ausente/obsoleta -> `Sin conexión reciente`;
3. incidencia activa -> `Gestionando una incidencia`;
4. transfer `passenger_on_board`/`in_progress` -> `Dirigiéndose al destino`;
5. transfer `driver_arrived` -> `Esperando al pasajero`;
6. transfer `driver_en_route` -> `Dirigiéndose a una recogida`;
7. `standby_mode=shuttle_rotation` -> `En shuttle rotation`;
8. driver `standby` -> `En standby`;
9. driver `break` -> `Pausado`;
10. driver `available` -> `Esperando asignación`;
11. fallback al `DriverStatus` traducido.

Este selector debe vivir en `packages/domain` y usar el mismo input que el Live Map web.

## 6. Navegación por rol

Una profundidad máxima recomendada de tres niveles: tab -> lista/home -> detalle. Edición breve usa modal/bottom sheet; formularios largos son pantallas completas. Cualquier notificación resuelve primero sesión, evento y permiso antes de navegar.

```mermaid
flowchart TD
    Root[Root] --> Bootstrap[Bootstrap sesión y versión]
    Bootstrap --> Auth[Auth stack]
    Bootstrap --> Event[Seleccionar evento]
    Bootstrap --> DriverTabs[Driver tabs]
    Bootstrap --> ClientTabs[Client tabs]
    Bootstrap --> CoordinatorTabs[Coordinator tabs]

    Auth --> Login[Login]
    Auth --> Recovery[Recuperación]
    Auth --> Invite[Invitación o join link]

    DriverTabs --> DHome[Inicio]
    DriverTabs --> DTransfers[Transfers]
    DriverTabs --> DIncidents[Incidencias]
    DriverTabs --> DProfile[Perfil y turno]
    DHome --> DCurrent[Servicio actual]
    DCurrent --> DRoute[Mapa y ruta]

    ClientTabs --> CHome[Inicio]
    ClientTabs --> CRequest[Solicitar]
    ClientTabs --> CTransfers[Transfers]
    ClientTabs --> CProfile[Perfil]
    CTransfers --> CDetail[Detalle]

    CoordinatorTabs --> OHome[Resumen]
    CoordinatorTabs --> OMap[Live Map]
    CoordinatorTabs --> OTransfers[Transfers]
    CoordinatorTabs --> OIncidents[Incidencias]
    CoordinatorTabs --> OMore[Más]
    OMap --> DriverSheet[Driver bottom sheet]
    OTransfers --> OTransferDetail[Detalle rápido]
```

### 6.1 Árbol Driver

```text
(driver)/
├── home                         tab
│   ├── shift-permissions        modal/pantalla
│   ├── current-transfer/[id]    stack
│   └── route/[id]               stack full-screen
├── transfers                    tab
│   └── [id]                     stack
├── incidents                    tab
│   ├── new                      modal full-screen
│   └── [id]                     stack
└── profile                      tab
    ├── shift-history            stack
    ├── permissions              stack
    └── settings                 stack
```

No se recomienda una pestaña independiente “Mapa”: la ruta forma parte del servicio actual y evita una navegación vacía fuera de turno.

### 6.2 Árbol Client

```text
(client)/
├── home                         tab
│   └── transfer/[id]            stack
├── request                      tab
│   ├── location-search          modal
│   └── confirmation             stack
├── transfers                    tab
│   └── [id]                     stack
└── profile                      tab
    └── settings                 stack
```

### 6.3 Árbol Coordinator

```text
(coordinator)/
├── overview                     tab
│   ├── driver/[id]              stack
│   ├── transfer/[id]            stack
│   └── incident/[id]            stack
├── live-map                     tab
│   └── selected-driver          bottom sheet
├── transfers                    tab
│   └── [id]                     stack
├── incidents                    tab
│   └── [id]                     stack
└── more                         tab
    ├── drivers                  stack
    ├── shifts                   stack
    ├── notifications            stack
    └── settings                 stack
```

## 7. Inventario inicial de pantallas

### 7.1 Comunes

| Pantalla / ruta     | Rol    | Objetivo y datos                | Acciones                   | Estados y offline                                      | Deep link                  |
| ------------------- | ------ | ------------------------------- | -------------------------- | ------------------------------------------------------ | -------------------------- |
| `/(auth)/login`     | todos  | email/password, estado Auth     | login, recuperar           | loading/error; no login offline                        | `veyro://login`            |
| `/(auth)/recovery`  | todos  | email/token                     | solicitar/cambiar password | error seguro; requiere red                             | callback Auth              |
| `/bootstrap`        | todos  | sesión, versión, memberships    | restaurar/refrescar        | skeleton; cache solo para decidir UI, no autorizar     | destino de splash          |
| `/select-event`     | todos  | eventos activos y roles         | seleccionar evento         | cache visible; selección requiere membresía revalidada | `veyro://event/:id`        |
| `/notifications`    | todos  | inbox paginado propuesto        | abrir, marcar leído        | cache local; ack en cola                               | `veyro://notification/:id` |
| `/profile`          | todos  | perfil y evento                 | logout, idioma, tema       | lectura cache; logout trata outbox                     | `veyro://profile`          |
| `/settings`         | todos  | idioma, tema, privacidad        | preferencias               | completamente local salvo preferencias push            | no                         |
| `/permissions`      | driver | estado ubicación/notificaciones | abrir ajustes, reintentar  | instrucciones siempre disponibles                      | `veyro://permissions`      |
| `/offline`          | todos  | red y cola pendiente            | reintentar, inspeccionar   | pantalla nativa de contingencia                        | no                         |
| `/upgrade-required` | todos  | minimum supported version       | abrir store                | bloqueante                                             | push/config remota         |
| `/unauthorized`     | todos  | acceso revocado/rol inválido    | cambiar evento, logout     | sin datos sensibles                                    | cualquier enlace inválido  |

### 7.2 Driver

| Pantalla / ruta          | Datos                                                         | Acciones                                | Vacío/loading/error                    | Offline y enlace                                                          |
| ------------------------ | ------------------------------------------------------------- | --------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------- |
| `/(driver)/home`         | driver, turno, vehículo, current/next transfer                | start/end shift, abrir servicio         | off shift; skeleton; error retry       | último snapshot; `veyro://driver/home`                                    |
| `/shift/start`           | permisos y política                                           | confirmar turno/tracking                | permiso bloqueado o ubicación opcional | iniciar turno requiere red; ubicación inicial puede ser null              |
| `/current-transfer/[id]` | transfer, locations, client permitido, flight, notes, vehicle | transición, llamar, navegar, incidencia | sin servicio; estado obsoleto          | snapshot completo; transiciones seguras en outbox                         |
| `/route/[id]`            | posición, polyline, target, ETA                               | centrar, navegación externa             | ruta no disponible                     | muestra destino/cache; navegación externa puede funcionar según proveedor |
| `/transfers`             | actuales/próximos/histórico paginado                          | filtrar, abrir                          | lista vacía                            | próximos descargados                                                      |
| `/transfers/[id]`        | DTO asignado                                                  | abrir ruta/contacto                     | forbidden/not found                    | snapshot si sigue autorizado al descargar                                 |
| `/incidents`             | propias recientes                                             | abrir/nueva                             | vacío                                  | cache                                                                     |
| `/incidents/new`         | driver/transfer actual                                        | crear                                   | validation/error                       | outbox con `clientMutationId`                                             |
| `/incidents/[id]`        | estado/resolución                                             | refrescar/contactar                     | not found                              | cache + realtime al volver                                                |
| `/shift-history`         | `driver_shifts` propios                                       | paginar                                 | vacío                                  | cache de últimos turnos                                                   |

### 7.3 Client

| Pantalla / ruta            | Datos                                                           | Acciones                    | Vacío/loading/error          | Offline y enlace                                               |
| -------------------------- | --------------------------------------------------------------- | --------------------------- | ---------------------------- | -------------------------------------------------------------- |
| `/(client)/home`           | transfer prioritario, safe vehicle/driver, ETA, nearby count    | abrir/cancelar según reglas | sin transfer                 | snapshot; `veyro://client/home`                                |
| `/request`                 | locations, fecha, capacidad, flight, notes                      | validar/crear               | sin locations/provider error | borrador local; envío requiere red                             |
| `/request/location-search` | GeocodingProvider server-side                                   | buscar/seleccionar          | no results/rate limit        | resultados recientes solo como ayuda, selección final validada |
| `/transfers`               | propios paginados                                               | abrir/filtrar               | vacío                        | cache                                                          |
| `/transfers/[id]`          | transfer propio, historia pública, ETA, datos asignados seguros | cancelar/editar notes       | forbidden/not found          | snapshot; `veyro://client/transfer/:id`                        |
| `/transfers/[id]/edit`     | campos permitidos por estado                                    | guardar/cancelar            | conflicto de versión         | notes en outbox; otros cambios requieren red                   |

### 7.4 Coordinator

| Pantalla / ruta           | Datos                                                    | Acciones                                    | Vacío/loading/error   | Offline y enlace                                                         |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------- | --------------------- | ------------------------------------------------------------------------ |
| `/(coordinator)/overview` | KPIs operativos, atención, drivers en turno, incidencias | abrir entidad                               | evento tranquilo      | último snapshot; acciones requieren confirmación de red                  |
| `/live-map`               | ubicaciones, locations, transfers activos                | seleccionar/centrar/fit                     | sin drivers/map error | markers cache con etiqueta de antigüedad; `veyro://coordinator/live-map` |
| `/live-map/driver/[id]`   | estado derivado, transfer, vehículo, ruta                | detalle/llamar                              | ubicación obsoleta    | bottom sheet cache; ruta requiere red                                    |
| `/transfers`              | lista operativa paginada                                 | filtros/abrir                               | vacío                 | cache                                                                    |
| `/transfers/[id]`         | detalle, assignment explanation resumida, history        | notas, rechazo, assignment rápido permitido | conflicto/forbidden   | lectura cache; mutaciones críticas online                                |
| `/incidents`              | abiertas/recientes                                       | filtrar/abrir                               | vacío                 | cache                                                                    |
| `/incidents/[id]`         | detalle y actor                                          | cambiar estado/contactar                    | conflict              | mutación online o cola solo si idempotente                               |
| `/drivers`                | drivers del evento, turno/online                         | abrir/contactar                             | vacío                 | cache                                                                    |
| `/drivers/[id]`           | driver, vehículo, turno, servicio, ubicación             | llamar/ver transfer                         | no location           | cache                                                                    |
| `/shifts`                 | activos y recientes                                      | filtrar                                     | vacío                 | cache                                                                    |

## 8. Arquitectura de datos e integración

### 8.1 Matriz de acceso

| Caso                               | Canal                                                      | Razón                                                                    |
| ---------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| Login, refresh, logout             | Supabase Auth directo                                      | soporte oficial móvil y tokens RLS                                       |
| Perfil, eventos/membresías propias | Data API con RLS                                           | lectura simple y de bajo riesgo                                          |
| Transfers propios/asignados        | Data API con columnas explícitas                           | RLS existente; evitar `select *` en DTO móvil                            |
| Turno propio                       | RPC `start_driver_shift` / `end_driver_shift`              | transacción, idempotencia y reglas existentes                            |
| Estado del transfer por driver     | RPC/endpoint que reutiliza `driver_update_transfer_status` | protege máquina de estados                                               |
| Current location del driver        | nueva RPC cliente-segura                                   | debe exigir usuario, evento, driver y turno activo                       |
| Conteo nearby y ETA cliente        | BFF                                                        | agregado privado y routing con secreto                                   |
| Route geometry                     | BFF                                                        | TomTom key, rate limiting y cache server-side                            |
| Geocoding                          | BFF                                                        | provider/rate limit; el usuario móvil autorizado depende del caso de uso |
| Crear transfer + auto assignment   | BFF                                                        | orquestación privilegiada y service role                                 |
| Rechazar/assignment coordinador    | BFF                                                        | transición crítica, email/push y validación de evento                    |
| Actualizar notes                   | BFF                                                        | reglas distintas client/coordinator y auditoría                          |
| Incidencias                        | BFF o RPC dedicada                                         | transición driver/coordinator y auditoría                                |
| Push token/preferencias            | BFF                                                        | valida token, instalación y propiedad del usuario                        |
| Realtime                           | Supabase directo                                           | RLS + filtros; refetch al reconectar                                     |

El publishable/anon key de Supabase puede estar en el bundle cuando RLS y grants son correctos. `SUPABASE_SERVICE_ROLE_KEY`, TomTom, SMTP/Resend y credenciales de proveedores permanecen exclusivamente en servidor.

#### Route Handlers frente a Edge Functions

Los casos privilegiados existentes dependen de módulos Node/Next (`server-only`, `nodemailer`, cookies, revalidación y admin client). La primera API móvil debe implementarse con Route Handlers Node en el mismo despliegue que la web y extraer cada caso de uso a un servicio server-side neutral invocado tanto por Server Action como por Route Handler. Esto evita duplicar asignación, emails y validaciones.

Supabase Edge Functions siguen siendo una opción válida para workloads que necesiten ejecución desacoplada o cercana a la base de datos, especialmente workers de notificaciones. No se recomiendan como primera capa porque obligarían a reescribir inmediatamente servicios Node para Deno y crearían dos implementaciones. Una migración futura se hará por endpoint detrás de los mismos contratos `packages/api-contracts`, no desde las pantallas.

### 8.2 API móvil versionada

Ruta base recomendada: `https://<web-host>/api/mobile/v1`. Autenticación: `Authorization: Bearer <access_token>`. El handler valida el token con Supabase, deriva `userId`, carga membresía activa para `X-Veyro-Event-Id` y nunca acepta el rol como autoridad desde el cliente.

Contratos iniciales:

| Método y endpoint                        | Roles                               | Resultado                                                                       |
| ---------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| `GET /session/context`                   | todos                               | perfil, eventos activos, rol por evento, capacidades y config remota no secreta |
| `GET /driver/home`                       | driver                              | turno, vehículo, current/next transfers, incidencias                            |
| `POST /driver/location`                  | driver                              | upsert current location con turno activo y freshness guard                      |
| `POST /driver/transfers/:id/status`      | driver asignado                     | transición atómica e idempotente                                                |
| `POST /driver/incidents`                 | driver                              | incidencia propia/transfer asignado                                             |
| `GET /client/home`                       | client                              | DTO seguro de transfer, nearby count, ETA y vehículo aprobado                   |
| `POST /client/transfers`                 | client                              | creación + intento de asignación central                                        |
| `PATCH /transfers/:id/notes`             | client/coordinator                  | reglas de estado/propiedad + audit event                                        |
| `POST /transfers/:id/cancel`             | client autorizado                   | cancelación con reglas actuales                                                 |
| `GET /coordinator/overview`              | coordinator                         | agregados operativos del evento                                                 |
| `GET /coordinator/live-map`              | coordinator                         | DTO mínimo de drivers activos/locations                                         |
| `GET /routing/driver-route`              | coordinator/driver/client según DTO | geometry y ETA limitados al caso autorizado                                     |
| `POST /coordinator/transfers/:id/reject` | coordinator                         | rechazo + outbox email/push                                                     |
| `POST /devices`                          | todos                               | registrar/rotar push token por instalación                                      |
| `DELETE /devices/:installationId`        | propietario                         | revocar token en logout/desinstalación conocida                                 |

Todos los comandos incluyen `Idempotency-Key` (UUID generado por instalación) y el servidor persiste/deduplica operaciones con efectos externos. Nunca se deduplica solo en memoria.

Respuesta de error normalizada:

```ts
type MobileApiError = {
  code: string;
  messageKey: string;
  retryable: boolean;
  correlationId: string;
  fieldErrors?: Record<string, string>;
};
```

No devolver stack traces, SQL, payloads de proveedor, claves ni metadata completa del assignment engine.

### 8.3 Capas móviles

```text
screen/component
  -> feature hook/use-case
      -> repository interface
          -> Supabase adapter | Mobile API adapter | SQLite adapter
      -> query cache
      -> telemetry scrubber
```

Las pantallas no importan Supabase directamente. Los repositories exponen DTOs de dominio y permiten mocks deterministas. Las suscripciones Realtime llaman a un único `RealtimeCoordinator`, que parchea o invalida claves TanStack Query.

### 8.4 Caché, paginación y optimistic updates

- Query keys: `['event', eventId, role, resource, filters]`.
- Paginación por cursor (`created_at,id` o `requested_pickup_at,id`), no offsets para listas mutables.
- Stale times orientativos: current transfer 15 s; driver location 5-15 s; listas 30 s; configuración 5 min.
- Refetch obligatorio al recuperar foreground, token, conexión o canal Realtime.
- Optimistic solo para preferencias, read receipts y notes con versión conocida.
- No optimistic final para asignación, rechazo, estado transfer o fin de turno; mostrar pending hasta confirmación server-side.
- Realtime no sustituye el fetch inicial ni la reconciliación tras desconexión.

### 8.5 Control de concurrencia

Añadir `updated_at`/ETag al DTO mutable y enviar `If-Match` o `expectedUpdatedAt`. Si servidor detecta conflicto:

- datos críticos: rechazar con `conflict`, refetch y pedir confirmación;
- `notes`: no aplicar last-write-wins silencioso; mostrar versión nueva y permitir reintento;
- current location: aceptar solo `recorded_at` más reciente, como ya hace `keep_newest_driver_location`;
- transición de transfer: RPC con lock y estado previo esperado;
- turno: RPC idempotente e índice parcial.

## 9. Autenticación, sesión y evento

### 9.1 Cliente Supabase móvil

Usar `@supabase/supabase-js` con `persistSession`, `autoRefreshToken`, `detectSessionInUrl: false` y `processLock`. El refresco automático se inicia solo con `AppState=active` y se detiene en background. La storage adapter debe escribir el material de sesión en el almacén cifrado; no usar almacenamiento plano.

Secuencia:

```mermaid
sequenceDiagram
    participant U as Usuario
    participant A as App Expo
    participant SA as Supabase Auth
    participant B as Mobile BFF
    participant DB as PostgreSQL/RLS

    U->>A: Email + password o auth link
    A->>SA: signIn / exchangeCodeForSession
    SA-->>A: access + refresh token
    A->>A: Persistir sesión cifrada
    A->>B: GET /session/context + Bearer
    B->>SA: Validar usuario/token
    B->>DB: Membresías activas
    DB-->>B: Eventos + rol por evento
    B-->>A: Contexto permitido
    A->>A: Seleccionar evento local
    A->>DB: Lecturas con JWT + RLS
```

### 9.2 Deep links de Auth

Configurar esquema `veyro://` y Universal Links/App Links sobre un dominio controlado, por ejemplo `https://app.veyro.../auth/callback`. Los redirect URLs deben registrarse en Supabase. El handler:

1. valida host/esquema y tipo de callback;
2. intercambia código/tokens con Supabase;
3. elimina parámetros sensibles del estado de navegación;
4. carga contexto real del servidor;
5. navega al evento/rol autorizado, no al destino ciego del enlace.

Invitaciones y join links web existentes pueden redirigir a Universal Link cuando la app esté instalada y mantener web fallback.

### 9.3 Selección de evento

`selectedEventId` se guarda cifrado como preferencia, no como autorización. En cada arranque/foreground:

- refetch de membresías;
- si el evento ya no es activo o la membresía fue revocada, limpiar cache de ese evento;
- si queda un único evento, entrar directamente;
- si hay varios, conservar selección válida o mostrar selector;
- si no hay eventos, mostrar estado `no-events` sin datos cacheados de sesiones previas.

### 9.4 Logout, revocación y varias sesiones

Logout detiene tracking y Realtime, revoca push token de la instalación, intenta sincronizar acciones permitidas y exige decisión si hay outbox crítico. Después borra sesión, claves de query y DB cifrada. La revocación remota llega por Auth/Realtime o se detecta al refetch; la app bloquea contenido y purga el evento.

Un driver conectado en dos dispositivos no debe generar dos streams en conflicto. La RPC de ubicación acepta `installation_id`, `sequence` y `recorded_at`; una política de producto debe elegir entre “último punto gana” o una instalación primaria por turno. Recomendación inicial: una instalación activa por turno, reclamada al iniciar tracking y reemplazada con confirmación visible.

## 10. Tiempo real

### 10.1 Matriz de suscripciones

| Rol         | Entidad            | Filtro mínimo                           | Uso                                  |
| ----------- | ------------------ | --------------------------------------- | ------------------------------------ |
| Driver      | `transfers`        | transfer asignado/visible por RLS       | assignments, estado, notes, vehículo |
| Driver      | `incidents`        | `driver_id` propio                      | resolución/actualización             |
| Driver      | `driver_shifts`    | `driver_id` propio                      | cierre administrativo                |
| Client      | `transfers`        | RLS del cliente; preferible ids propios | estado, asignación, notes, llegada   |
| Coordinator | `transfers`        | `event_id=eq.<active>`                  | operación                            |
| Coordinator | `driver_locations` | `event_id=eq.<active>`                  | markers actuales                     |
| Coordinator | `driver_shifts`    | `event_id=eq.<active>`                  | visibilidad activa                   |
| Coordinator | `incidents`        | `event_id=eq.<active>`                  | alertas                              |

No suscribir al cliente a `driver_locations`. Su ETA/estado live se obtiene mediante DTO protegido y actualizaciones de transfer.

```mermaid
sequenceDiagram
    participant DB as PostgreSQL
    participant RT as Supabase Realtime
    participant RC as RealtimeCoordinator
    participant Q as TanStack Query
    participant UI as Pantalla

    DB-->>RT: INSERT/UPDATE autorizado
    RT-->>RC: evento filtrado + RLS
    RC->>RC: dedupe por tabla/id/updated_at
    RC->>Q: patch entidad o invalidate query
    Q-->>UI: estado reconciliado
    Note over RC,Q: Tras reconnect se hace refetch completo
```

### 10.2 Recuperación y escala

- Detectar estados `SUBSCRIBED`, `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`.
- Backoff con jitter y máximo; no bucle rápido.
- Al reconectar, refetch por `updated_at` o snapshot completo según recurso.
- Dedupe por `(table,id,updated_at)` y nunca hacer append ciego de markers.
- Pausar canales no críticos en background; push despierta la UI, pero no garantiza sync silenciosa.
- Para escala alta, migrar `driver_locations` a canales privados Broadcast. Supabase advierte que Postgres Changes autoriza cada cambio por suscriptor y escala con suscriptores.

## 11. Turnos y tracking de ubicación

### 11.1 Ciclo de turno

```mermaid
stateDiagram-v2
    [*] --> OffShift
    OffShift --> Starting: Start shift
    Starting --> ActiveNoPermission: RPC OK, permiso insuficiente
    Starting --> Tracking: RPC OK + permiso
    ActiveNoPermission --> Tracking: permiso concedido
    Tracking --> Degraded: red perdida / GPS limitado
    Degraded --> Tracking: recuperado
    Tracking --> Ending: End shift
    Degraded --> Ending: End shift
    Ending --> Tracking: transfer activo bloquea cierre
    Ending --> OffShift: RPC completa turno
    OffShift --> [*]
```

El turno puede comenzar sin posición inicial; el driver queda activo en DB pero no aparece en Live Map hasta que exista ubicación reciente. No debe presentarse como disponible si los permisos necesarios faltan: mostrar un estado operativo degradado y una alerta al coordinador si persiste.

### 11.2 Política de tracking

La tarea `VEYRO_DRIVER_LOCATION_TASK` se define en módulo top-level, no dentro de un componente. Solo se inicia después de un gesto del usuario, turno activo confirmado y permisos suficientes.

Cadencia inicial orientativa, validable en piloto:

| Contexto                       | `timeInterval` objetivo     | `distanceInterval` | Precisión                | Motivo                           |
| ------------------------------ | --------------------------- | ------------------ | ------------------------ | -------------------------------- |
| Foreground con transfer activo | 5-10 s                      | 15-25 m            | high/best for navigation | ETA y operación                  |
| Background con transfer activo | 10-20 s                     | 25-50 m            | high                     | equilibrio visibilidad/batería   |
| En turno disponible/standby    | 30-60 s                     | 50-100 m           | balanced                 | nearby/live map sin sobreconsumo |
| Estacionario prolongado        | 60-120 s o deferred updates | 100 m              | balanced                 | ahorrar batería                  |
| Fuera de turno                 | detenido                    | n/a                | n/a                      | privacidad obligatoria           |

No enviar cada callback del GPS. Validar coordenadas, accuracy y timestamp; coalescer lotes y subir solo el punto válido más reciente. Recalcular ETA/ruta solo si cambian etapa/target, se desplaza una distancia significativa o caduca el cache.

### 11.3 Payload y RPC recomendada

```ts
type DriverLocationUpdate = {
  eventId: string;
  installationId: string;
  sequence: number;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  headingDegrees?: number;
  speedMps?: number;
  recordedAt: string;
  source: "foreground" | "background";
  isMocked?: boolean;
};
```

La RPC obtiene `auth.uid()`, resuelve driver/evento y exige `driver_shifts.status='active'`. Rechaza puntos futuros, demasiado antiguos, fuera de rango, con secuencia anterior o de otra instalación. Hace upsert en `driver_locations` y actualiza la proyección `drivers`, sin crear histórico.

```mermaid
sequenceDiagram
    participant OS as iOS/Android
    participant T as Expo Task
    participant O as Outbox cifrado
    participant RPC as location RPC
    participant DL as driver_locations
    participant RT as Realtime

    OS-->>T: punto GPS
    T->>T: validar + coalescer
    alt online y turno conocido activo
        T->>RPC: último punto + sequence
        RPC->>RPC: validar auth, membresía y turno
        RPC->>DL: upsert event_id + driver_id
        DL-->>RT: UPDATE/INSERT
    else offline
        T->>O: reemplazar pending current point
    end
    O->>RPC: sync último punto al recuperar red
```

### 11.4 Permisos iOS

- Pedir `When In Use` en contexto, al preparar el turno.
- Explicar claramente el beneficio antes de solicitar `Always`.
- Declarar `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription` y background mode `location`.
- Mostrar tracking activo en la UI y respetar el indicador del sistema.
- iOS puede suspender o terminar la app; al relanzar se reconstruye la sesión de tracking si el turno sigue activo y el sistema lo permite.
- Un force-quit explícito puede impedir relanzar la tarea hasta que el usuario abra de nuevo la app. No prometer tracking infalible.

### 11.5 Permisos Android

- Solicitar foreground precise/approximate primero; background en un paso separado.
- Declarar `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION` cuando proceda, `FOREGROUND_SERVICE` y `FOREGROUND_SERVICE_LOCATION`.
- Iniciar foreground service de location mientras la Activity es visible; Android 12+ limita inicios desde background y Android 14+ valida tipo y permisos.
- Notificación persistente del servicio con acción para abrir Veyro/detener conforme a reglas de turno.
- Preparar Permissions Declaration, disclosure prominente, vídeo y privacy policy para Google Play.

### 11.6 Casos excepcionales

| Caso                  | Respuesta                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------- |
| Olvida terminar turno | alerta push/local y coordinador; auto-cierre solo mediante política explícita y auditada |
| Teléfono apagado      | marcar stale/offline por `recorded_at`; no inventar posición                             |
| App cerrada por OS    | task/background service intenta continuar; reconciliar al relanzar                       |
| Force-quit            | mostrar aviso al siguiente arranque; coordinator ve stale                                |
| Permiso revocado      | detener task, marcar degradado, guiar a Settings; nunca loop de prompts                  |
| Internet perdido      | guardar solo último punto pendiente; no construir historial oculto                       |
| Cierre administrativo | Realtime/push detiene task; refetch de turno al volver a foreground                      |
| Segundo dispositivo   | reclamar instalación activa o pedir confirmación de reemplazo                            |
| Cambio de vehículo    | Realtime actualiza cache; confirmar antes de servicio activo si hay conflicto            |

### 11.7 Retención y privacidad

La base central conserva solo la posición actual. En dispositivo, el punto pendiente se elimina tras ack, fin de turno o TTL corto (máximo recomendado 24 h). No se envían coordenadas a analytics/crash reporting. La política de privacidad debe explicar finalidad, visibilidad, periodo, background y revocación.

## 12. Mapas, rutas y ETA

### 12.1 Contratos desacoplados

```ts
interface MapDisplayProvider {
  fitToCoordinates(points: GeoPoint[]): void;
  renderMarkers(markers: MapMarker[]): void;
  renderPolyline(route: GeoPoint[]): void;
}

interface MobileRoutingService {
  getRoute(input: AuthorizedRouteRequest): Promise<RouteEstimate>;
}
```

`MapDisplayProvider` es local/UI. `MobileRoutingService` llama al BFF, que reutiliza `RoutingProvider`. TomTom nunca se invoca desde la app.

### 12.2 Tipos de ruta

| Concepto            | Fuente                                   | Persistencia/uso                                 |
| ------------------- | ---------------------------------------- | ------------------------------------------------ |
| Ruta planificada    | TomTom entre puntos operativos           | cache server/móvil con TTL                       |
| Ruta de navegación  | app externa elegida                      | no se guarda en Veyro                            |
| Posición real       | `driver_locations`                       | solo última posición                             |
| Historial recorrido | no implementado                          | requeriría tabla/retención/consentimiento nuevos |
| ETA                 | `RoutingProvider`, tráfico cuando TomTom | DTO cliente/driver/coordinator; puede cachearse  |

Rutas que pueden solicitarse:

- driver actual -> pickup mientras status es `assigned`, `confirmed` o `driver_en_route`;
- pickup -> dropoff como preview y durante pasajero a bordo;
- posición actual -> dropoff para el Live Map en etapas posteriores;
- cliente: solo ETA/geometry limitada del driver asignado si privacidad lo aprueba;
- coordinator: ruta del driver seleccionado, una a la vez, como en `live-route-server.ts`.

### 12.3 Live Map móvil del coordinador

Contiene solo mapa, event locations importantes, drivers activos/recentes, fit/recenter y un bottom sheet. No incluye paneles grandes ni todos los filtros web. El marker seleccionado se resalta y se dibuja una única polyline. Cambiar selección cancela request anterior. Cache key incluye evento, driver, transfer, etapa, origen redondeado y target; TTL inicial 30 s, coherente con web.

Al tocar una location: nombre, tipo, dirección y conteos agregados opcionales calculados server-side. Al tocar driver: estado derivado, transfer, origen/destino, ETA, vehículo y acciones autorizadas.

### 12.4 Navegación externa

Presentar action sheet con Apple Maps (iOS), Google Maps y Waze si están instalados. Usar coordenadas y label seguro, validar scheme y ofrecer fallback web. No enviar notas, teléfonos ni nombres a la URL del proveedor.

### 12.5 Coste y límites

- TomTom: mantener key server-side, caching, rate limit y monitorización de cuota.
- iOS Apple Maps: sujeto a términos de Apple y plataforma.
- MapLibre/OpenFreeMap: conservar atribución OpenStreetMap y prever tiles propios si el servicio público deja de ofrecer disponibilidad suficiente.
- OSM/Esri/CARTO web no se asumen automáticamente válidos para una app móvil de alto tráfico.
- Mapas offline completos quedan fuera: licencias y almacenamiento requieren un proyecto propio.

## 13. Notificaciones push

### 13.1 Modelo propuesto

Se requieren migraciones futuras, no incluidas en esta tarea:

- `device_installations`: `id`, `user_id`, `platform`, `expo_push_token`, `native_push_token`, `app_version`, `locale`, `timezone`, `status`, `last_seen_at`, timestamps; unique token/installation.
- `notification_preferences`: user/event/category + enabled/quiet hours.
- `notification_outbox`: evento de dominio, destinatario, dedupe key, payload seguro, estado, attempts, next_attempt_at.
- `notification_deliveries`: channel, provider id/ticket, receipt, delivered/failed timestamps y error sanitizado.

RLS: usuario gestiona sus instalaciones/preferencias; outbox/deliveries solo servidor; coordinador no ve tokens.

```mermaid
sequenceDiagram
    participant Domain as Acción/RPC
    participant Outbox as notification_outbox
    participant W as Worker server
    participant EPS as Expo Push Service
    participant OS as APNs/FCM
    participant App as Veyro móvil

    Domain->>Outbox: insert con dedupe_key
    W->>Outbox: claim pendiente
    W->>EPS: push sin PII sensible
    EPS-->>W: ticket
    W->>Outbox: estado sent + ticket
    EPS->>OS: entrega
    OS->>App: notificación/deep link
    W->>EPS: consultar receipt
    EPS-->>W: ok o DeviceNotRegistered
    W->>Outbox: delivery final
    W->>W: desactivar token inválido
```

### 13.2 Eventos por rol

**Driver:** nuevo assignment, modificación/cancelación, cambio de vehículo/hora, nueva note, incidencia actualizada y recordatorio de turno.

**Client:** confirmación, driver asignado/en camino/llegado, cambio de hora/vehículo, cancelación/rechazo, note relevante y completado.

**Coordinator:** nueva solicitud, `needs_attention`, incidencia, driver stale/offline, turno anómalo, retraso/conflicto.

### 13.3 Garantías

- Dedupe por `eventType + entityId + entityVersion + recipient`.
- Varios dispositivos por usuario; preferencias por evento/categoría.
- Payload de lock screen mínimo: “Hay una actualización en tu transfer”; detalles al abrir y autorizar.
- Push no es fuente de verdad. Al pulsar, la app refetch y valida rol/evento.
- Email existente sigue funcionando; outbox puede fan-out a email + push sin enviar dos emails.
- Procesar tickets/receipts, backoff 429/5xx y desactivar `DeviceNotRegistered`.
- Expo Push Service es gratuito y limita actualmente 600 notificaciones/s/proyecto; abstraer `PushProvider` permite migrar a APNs/FCM directos.
- Notificaciones silenciosas son una optimización oportunista, no un mecanismo garantizado de sincronización.

## 14. Offline y conectividad degradada

### 14.1 Datos locales

SQLite cifrado contiene:

- contexto mínimo de perfil/eventos y última validación;
- current/next transfers autorizados y locations referenciadas;
- vehículo propio/asignado y contacto permitido;
- notes, flight data e incidencias recientes;
- cache de rutas con expiry;
- outbox de mutaciones;
- metadatos de sync, nunca service keys.

TTL orientativo: datos operativos hasta fin del evento + 24 h; historial paginado 7 días; route geometry horas o hasta cambio; ubicación pendiente 24 h máximo. Logout purga todo salvo logs no personales agregados.

### 14.2 Acciones offline

| Acción                         | Offline                      | Estrategia                                                        |
| ------------------------------ | ---------------------------- | ----------------------------------------------------------------- |
| Leer current/next transfer     | sí                           | snapshot con banner y timestamp                                   |
| Ver notes/flight/location      | sí                           | cache cifrado                                                     |
| Abrir navegación externa       | sí parcial                   | coordenadas cacheadas; depende del proveedor                      |
| Crear borrador client transfer | sí                           | borrador local, no prometer solicitud creada                      |
| Actualizar notes               | sí condicional               | outbox + expectedUpdatedAt; resolver conflicto                    |
| Reportar incidencia            | sí                           | outbox alta prioridad + idempotency key                           |
| Marcar transición driver       | sí para ciertas transiciones | cola ordenada; UI `pendiente`; servidor valida al volver          |
| Start/end shift                | no por defecto               | requiere confirmación central para controlar tracking/visibilidad |
| Asignar/rechazar coordinator   | no                           | riesgo alto de conflicto                                          |
| Cancelar transfer              | no por defecto               | estado puede haber cambiado                                       |
| Ubicación                      | sí                           | coalescer solo el último punto actual                             |

### 14.3 Outbox

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> sending: red disponible + sesión válida
    sending --> acknowledged: 2xx/resultado idempotente
    sending --> pending: error retryable
    sending --> conflict: versión/estado cambió
    sending --> failed: error permanente
    conflict --> pending: usuario resuelve/reintenta
    acknowledged --> [*]
    failed --> [*]
```

Orden de sincronización:

1. refrescar sesión y membresía;
2. detener y marcar fallidas las mutaciones de eventos revocados;
3. ubicación actual coalescida;
4. transiciones de transfer en secuencia causal;
5. incidencias;
6. notes/preferencias;
7. refetch de entidades afectadas.

Cada registro incluye `id`, `kind`, `entityId`, `eventId`, `payloadEncrypted`, `idempotencyKey`, `expectedVersion`, `attempts`, `nextAttemptAt`, `createdAt`. Backoff exponencial con jitter y límite. Una transición rechazada por cambio de estado no se reintenta ciegamente.

### 14.4 UX offline

- Banner persistente y timestamp “actualizado hace…”.
- Indicador por acción: pendiente, sincronizada, conflicto, fallida.
- Nunca mostrar éxito definitivo antes de ack para acciones críticas.
- Pantalla de cola accesible al driver.
- Al cerrar sesión con acciones pendientes: intentar sync; si no, advertir que se descartarán y pedir confirmación. Una incidencia crítica puede conservarse cifrada solo con consentimiento y sesión revalidable.

## 15. Sistema visual móvil

La identidad Veyro se conserva mediante tokens, tono y jerarquía, no copiando layouts DOM. `app/globals.css`, `DESIGN_SYSTEM.md` y los componentes `GlassCard`, `Button`, `Modal`, `Drawer`, `ThemeToggle` son referencias visuales, no código portable.

### 15.1 Tokens compartidos

Crear en `packages/domain` o un paquete `design-tokens` sin dependencias de plataforma:

- colores semánticos `action`, `danger`, `info`, `ink`, `line`, `muted`, `panel`, `success`, `surface`, `warning`;
- spacing de 4/8 pt;
- radios máximo 8 px para cards operativas, salvo superficies de sistema/bottom sheets coherentes con marca;
- tipografía del sistema inicialmente para Dynamic Type y rendimiento;
- elevation, opacity y motion como valores semánticos.

La capa React Native convierte esos tokens en `StyleSheet`/theme. No trasladar `backdrop-filter` de Liquid Glass de forma indiscriminada: el blur nativo es costoso y reduce legibilidad. Reservarlo para barras y sheets, con fondos sólidos de fallback y `Reduce Transparency`.

### 15.2 Principios por rol

- **Driver:** una acción primaria visible, información grande, uso con una mano y estados inequívocos.
- **Client:** lenguaje sencillo, transfer actual primero y mínimos datos internos.
- **Coordinator:** densidad moderada, prioridades por riesgo, listas/cards; nada de tablas de escritorio.
- Touch targets de al menos 44x44 pt iOS / 48x48 dp Android.
- Soportar Dynamic Type, VoiceOver/TalkBack, orden de foco, labels y contraste WCAG AA.
- No usar solo color para estado; icono + texto.
- Haptics solo para confirmación, warning y error; respetar ajustes del sistema.
- Animaciones breves, cancelables y compatibles con Reduce Motion.
- Skeletons con dimensiones estables; errores con retry; empty states accionables.
- Notes conservan saltos, wrap y escape; teléfonos usan confirmación antes de llamar.

### 15.3 Tema

Tres preferencias: system, light, dark. El token theme se aplica antes del primer frame para evitar flash. El mapa selecciona estilo compatible, pero una falla de estilo no debe ocultar markers. Persistir preferencia por instalación y, si más adelante se sincroniza, resolver con `updated_at`.

## 16. Internacionalización

Idiomas iniciales: `es` y `en`. Reutilizar `messages/en.json`, `messages/es.json`, la función de lookup y convenciones de `src/i18n/`, extrayéndolas a un paquete neutral. Las claves exclusivas se agrupan bajo `mobile.*`; los conceptos de dominio conservan claves comunes.

Reglas:

- cero strings visibles hardcoded;
- plurales mediante `Intl.PluralRules`/ICU, no concatenaciones;
- fechas/horas en timezone del evento (`events.timezone`), mostrando zona cuando pueda haber ambigüedad;
- instantes enviados ISO UTC; formato local solo en presentación;
- distancias km/m según magnitud y locale;
- números de vuelo, matrícula, dirección y notes no se traducen;
- push se renderiza server-side con locale de instalación/usuario y fallback inglés;
- textos de permisos se mantienen también en `app.config.ts`/Info.plist/Android resources;
- metadatos App Store/Play Store se versionan por locale.

La preferencia se resuelve: elección del usuario -> metadata/perfil -> locale del dispositivo -> `en`. Un cambio de idioma invalida textos derivados, no los datos.

## 17. Seguridad y privacidad

### 17.1 Fronteras de confianza

```mermaid
flowchart TB
    Device[Dispositivo no confiable]
    PublicKey[Supabase publishable key]
    RLS[Data API + RLS]
    API[Mobile BFF]
    Secret[Service role y provider secrets]
    DB[(PostgreSQL)]

    Device --> PublicKey
    PublicKey --> RLS
    RLS --> DB
    Device -->|Bearer JWT| API
    API -->|valida usuario, evento, rol, ownership| DB
    Secret --> API
    API -. nunca devuelve secretos .-> Device
```

Controles obligatorios:

- RLS activa y grants mínimos en cualquier tabla expuesta.
- Columnas explícitas, no `select *`, en contratos móviles sensibles.
- BFF valida JWT, membership, role, event, ownership, estado e input Zod.
- Service role solo en servidor y después de una autorización de aplicación completa.
- Certificate pinning no es requisito inicial: complica rotación y no sustituye TLS; reevaluar con threat model.
- Logs y Sentry usan IDs/correlation ids; no names, teléfonos, emails, notes, flight details ni coordenadas.
- SQLite cifrado, key en SecureStore, bloqueo lógico tras logout/revocación.
- Ocultar contenido sensible en app switcher y valorar `FLAG_SECURE`/capture protection en pantallas concretas, sin romper soporte.
- Jailbreak/root detection solo como señal de riesgo, no como seguridad absoluta.
- Rate limit distribuido para geocoding, routing, Auth y comandos.
- CSP web no protege móvil; validar URLs/deep links y nunca ejecutar HTML remoto.

### 17.2 Exposición por rol

| Dato                | Client                                              | Driver                       | Coordinator                      |
| ------------------- | --------------------------------------------------- | ---------------------------- | -------------------------------- |
| Transfer            | solo propio                                         | solo asignado                | evento coordinado                |
| Notes               | propio; edición por estado                          | lectura asignado             | lectura/edición evento           |
| Current location    | nunca lista directa; ETA/posición aproximada futura | propia                       | drivers activos del evento       |
| Driver no asignado  | solo count agregado                                 | no                           | operativo del evento             |
| Vehículo            | DTO asignado aprobado                               | propio/asignado              | evento                           |
| Turnos              | no                                                  | propios                      | evento                           |
| Incidencias         | solo impacto público futuro                         | propias/asignadas            | evento                           |
| Assignment metadata | no                                                  | no salvo resultado necesario | explicación operativa sanitizada |

### 17.3 Datos personales y retención

Clasificar ubicación precisa, teléfono, notes y flight data como datos personales/operativos sensibles. Definir antes del piloto:

- responsable y encargado del tratamiento;
- base jurídica/consentimiento para background location;
- finalidades y destinatarios;
- TTL por cache, logs, transfer history y auth audit;
- proceso de acceso, exportación, rectificación y eliminación;
- política de baja que preserve obligaciones legales sin mantener tokens/ubicación activa;
- DPA con Supabase, Expo/Sentry y proveedores elegidos;
- privacy policy dentro de app y stores;
- disclosure visible antes de pedir background location.

Revisión legal obligatoria antes de publicar: RGPD/LOPDGDD, tracking laboral, geolocalización en segundo plano, datos de pasajeros/menores, llamadas, transferencias internacionales de proveedores y textos de consentimiento.

### 17.4 Threat matrix resumida

| Amenaza                         | Control                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| Manipular `eventId`             | membership/RLS server-side y claves de cache aisladas         |
| Driver suplanta otro `driverId` | derivar por `auth.uid()`; RPC no acepta autoridad del cliente |
| Cliente enumera drivers         | aggregate BFF; RLS niega `driver_locations`                   |
| Replay de transición            | idempotency key + estado esperado + lock RPC                  |
| Push token robado               | asociación user/installation, rotación y payload sin PII      |
| Sesión extraída                 | storage cifrado, refresh rotation de Supabase y revocación    |
| Location fuera de turno         | RPC exige turno activo; task se detiene y TTL local           |
| Deep link malicioso             | allowlist de schemes/hosts/rutas y autorización posterior     |
| Datos en telemetry              | scrubber central + tests de payload                           |

## 18. Testing y calidad

### 18.1 Pirámide

| Nivel              | Herramienta                         | Cobertura                                                       |
| ------------------ | ----------------------------------- | --------------------------------------------------------------- |
| Dominio compartido | Vitest                              | enums, estados derivados, schemas, conflict/idempotency helpers |
| Repositories       | Vitest/Jest + mocks MSW/fakes       | Supabase/BFF/SQLite adapters y errores                          |
| Componentes        | React Native Testing Library + Jest | render, interacción, a11y, estados                              |
| Navegación         | Expo Router testing utilities       | guards, role trees, deep links, back behavior                   |
| Integración DB     | Supabase local + tests SQL          | RLS, RPCs, turno, location, cross-event                         |
| E2E                | Maestro en dev builds               | ciclos client/driver/coordinator                                |
| Nativo/manual      | dispositivos iOS/Android reales     | permisos, GPS, background, kill, batería, push                  |

### 18.2 Suites mínimas

- Auth: restore/refresh/revocation/password/invite links y multi-event.
- RLS: anon/client/driver/coordinator, cross-event y cross-client.
- Turno: start/end idempotente, transfer activo bloquea, admin close.
- Tracking: permiso aproximado/preciso/revocado, offline coalesce, punto antiguo, segundo dispositivo.
- Transfer: lifecycle completo, notes, cancellation/rejection y assignment preservation.
- Realtime: disconnect/reconnect, duplicate events, cache patch y stale resync.
- Offline: outbox order, retry, conflict, logout pending y encrypted migration.
- Push: token rotation, dedupe, receipt invalid, locale y deep link.
- Maps: marker/polylines/camera, selected driver y provider failure.
- Accesibilidad: labels, focus, Dynamic Type 200 %, contraste y reduced motion.
- Actualizaciones: runtime incompatible, OTA rollback y minimum supported version.

### 18.3 Matriz manual obligatoria

- iPhone mínimo soportado y modelo actual; Android 7/8 de referencia y Android actual.
- Foreground, background, screen off, low power/battery saver, app terminada y reboot.
- 2G/3G simulada, alta latencia, pérdida intermitente, modo avión y cambio Wi-Fi/celular.
- Evento con múltiples drivers y al menos dos eventos/roles por usuario.
- Llamadas, navegación externa, push en foreground/background/terminated.
- TestFlight y Play Internal en builds release; no validar solo Expo dev client.

### 18.4 CI

Pipeline por PR:

1. install frozen lockfile;
2. lint/format/typecheck de workspace;
3. tests web existentes;
4. unit/component móvil;
5. build/export Expo y `expo-doctor`;
6. tests SQL con Supabase local para cambios de esquema;
7. secret scanning y dependency audit;
8. preview development build cuando cambian módulos/config nativos.

Nightly/release: E2E Maestro iOS/Android, bundle size, startup benchmark, smoke BFF y migrations dry run.

## 19. Observabilidad y operación

### 19.1 Señales

- crash-free sessions/users por app version/OS;
- cold/warm start, time-to-interactive y duración de queries;
- BFF latency/error por endpoint y correlation id;
- Realtime reconnects y tiempo desde último evento;
- outbox depth/oldest age/conflicts;
- location callback/send/ack rate, accuracy bucket y stale drivers, sin coordenadas en logs;
- push ticket/receipt, invalid tokens y latency;
- route/geocoding provider availability, fallback y rate limit;
- battery impact medido en piloto, no estimado solo por código.

### 19.2 Logging estructurado

Campos permitidos: timestamp, environment, release, platform, OS, device class, user pseudonymous id, event pseudonymous id, action, status, duration, error code, correlation id. Prohibidos: emails, teléfonos, nombres, notes, direcciones completas, token, JWT, API key y lat/lng.

### 19.3 Versionado, flags y rollback

- SemVer de app visible + `ios.buildNumber`/`android.versionCode` monotónicos.
- `runtimeVersion` con policy estable `appVersion`; cada cambio nativo que pueda
  romper compatibilidad debe incrementar la versión antes de publicar OTA.
- Canales EAS separados: development, preview/staging, production.
- OTA solo JS/assets compatibles; permisos, SDK, config plugin o código nativo requieren binary de store.
- Rollout gradual y rollback de update; conservar una versión estable anterior.
- Endpoint/config firmada con `minimumSupportedVersion`, maintenance mode y feature flags por evento/rol.
- Flags no sustituyen permisos; servidor sigue autorizando aunque la UI oculte.

## 20. Preparación para CarPlay

CarPlay es una evolución posterior y requiere aprobación/entitlement de Apple según categoría. Veyro puede encajar como driving task app y, si ofrece navegación propia, como navigation app; la decisión debe validarse con Apple antes de desarrollar.

Funciones apropiadas y glanceable:

- servicio actual y próximo destino;
- nombre corto del pickup/destination y ETA;
- abrir/iniciar navegación;
- acciones mínimas: confirmar, llegada, pasajero a bordo, completar;
- aviso de assignment/cancelación/incidencia;
- contacto por voz cuando esté permitido.

No mostrar:

- formularios, listas extensas, notes largas, assignment metadata;
- gestión de turnos detallada, incidencias con texto libre;
- live map de otros drivers;
- configuración o datos personales no necesarios.

Preparación arquitectónica:

- `CurrentTransferService`, `DriverActionService`, `RoutingService` y auth no dependen de UI;
- estados/commands y DTOs viven en paquetes neutrales;
- deep links y push identifican entidades, no rutas visuales rígidas;
- el renderer de mapas no forma parte del dominio;
- futuras escenas CarPlay usarán un Expo native module/config plugin o código Swift dentro de un development build/prebuild.

Expo Managed puro no elimina la necesidad nativa: CarPlay usa templates, scenes, entitlements y revisión Apple. No expulsar la app a bare prematuramente; utilizar Continuous Native Generation/config plugins mientras sea viable. Probar con CarPlay Simulator y vehículo real en su fase.

## 21. Publicación y distribución

### 21.1 Identidad y entornos

Identifiers propuestos, sujetos a propiedad de dominio:

- iOS: `com.veyro.app`, staging `com.veyro.app.staging`.
- Android: `com.veyro.app`, staging `com.veyro.app.staging`.
- EAS project/owner bajo cuenta empresarial, no personal.

Entornos development/staging/production usan proyectos Supabase y credenciales de proveedores separados. El bundle solo recibe `EXPO_PUBLIC_SUPABASE_URL`, publishable key, API base URL, environment y claves públicas de mapa restringidas. Secretos en EAS Secrets/servidor.

### 21.2 Builds

- Development builds internas desde Fase 0.
- Preview firmada para QA y Supabase staging.
- Production App Store/Play con perfil separado.
- EAS Build para credenciales y reproducibilidad; acceso por roles de equipo.
- EAS Submit después de revisión manual de metadata y compliance.
- Certificados/provisioning/FCM/APNs documentados en gestor seguro; nunca Git.

### 21.3 Piloto y stores

Orden recomendado:

1. simuladores + dispositivos del equipo;
2. TestFlight internal y Play Internal;
3. piloto cerrado en un evento real con feature flags;
4. TestFlight external/Play Closed;
5. producción gradual.

Checklist de publicación:

- privacy policy y soporte web públicos;
- textos de background location y vídeo/declaración Play;
- App Privacy labels y Data Safety coherentes con SDKs;
- credenciales de revisión con evento demo no sensible;
- screenshots EN/ES y metadatos;
- proceso de account deletion accesible;
- permisos de llamada, ubicación y notificaciones justificados;
- pruebas de restore session, deep links y push en release;
- monitorización/rollback y on-call durante el piloto.

App Store y Google Play revisan la aplicación binaria y sus declaraciones. La aprobación de background location no se presupone; su necesidad debe quedar demostrada como función central del driver.

## 22. Plan de desarrollo por fases

Cada fase termina con una release candidate verificable. No se empieza la siguiente si quedan fallos de seguridad o datos en la anterior.

### Fase 0 — Preparación y contratos

**Objetivo:** crear la base del monorepo y hacer móvil-seguro el backend sin alterar el comportamiento web.

**Funcionalidades/trabajo:** workspace, `apps/mobile`, paquetes domain/validation/i18n/contracts, tipos DB verificados, API Bearer base, entornos EAS, dev builds, CI, RFC de privacidad y RPC de location con turno activo.

**Dependencias:** cuentas Apple/Google/Expo de empresa, Supabase staging, dominio de Universal Links y decisiones legales de tracking.

**Riesgos:** extracción rompe imports web; endpoint móvil replica Server Actions; permisos de ubicación diseñados tarde.

**Criterios de aceptación:** web pasa su suite sin cambios funcionales; app abre en iOS/Android dev build; paquetes no importan Next/DOM; BFF valida token/evento; ubicación fuera de turno es rechazada en DB.

**Tests:** lint/typecheck/test workspace, tests de package boundaries, RLS/RPC local, smoke dev build, secret scan.

**Resultado esperado:** shell móvil vacío, backend preparado y contratos versionados.

### Fase 1 — Base común

**Objetivo:** sesión, evento, navegación, datos, tema, i18n, deep links y push foundation.

**Funcionalidades:** login/recovery/invitaciones, restore/refresh/logout, selector de evento, route guards, Supabase client móvil, TanStack Query, SQLite cifrado, error boundary, notifications permission/token, Universal/App Links y telemetry scrubber.

**Dependencias:** Fase 0, APNs/FCM/EAS credentials, redirect URLs Supabase.

**Riesgos:** sesión persistida incorrectamente, links que saltan autorización, schema local difícil de migrar.

**Criterios:** tres roles acceden solo a su árbol; revocación purga datos; EN/ES y tema funcionan; push token registra/revoca; deep link no autorizado termina en pantalla segura.

**Tests:** Auth/device lifecycle, multi-event, deep links, storage migration, logout con cache, navigation/a11y.

**Resultado:** plataforma móvil común lista para features de rol.

### Fase 2 — Driver operativo

**Objetivo:** completar el ciclo real de trabajo del driver.

**Funcionalidades:** turnos, vehículo, current/next transfers, detalle/notes/flight data, estados, ruta/navegación externa, tracking foreground/background, incidencias, offline básico y push assignments.

**Dependencias:** Fase 1, RPC location hardened, disclosures legales y routing BFF.

**Riesgos:** batería, permisos denegados, acciones offline fuera de orden, force-quit.

**Criterios:** start/end idempotente; no tracking off shift; driver aparece/desaparece correctamente; lifecycle completo con auditoría; datos esenciales abren offline; no puede operar transfers ajenos.

**Tests:** ciclo en dispositivos reales, background/kill/reboot, mode airplane, outbox, RLS, route failure y active transfer blocks end shift.

**Resultado:** driver puede completar un turno/evento desde móvil con degradación segura.

### Fase 3 — Client

**Objetivo:** solicitud y seguimiento simple y seguro.

**Funcionalidades:** home prioritario, crear transfer, location search, notes, listado/histórico, cancelación permitida, safe driver/vehicle DTO, nearby aggregate, ETA, llegada/rechazo y push.

**Dependencias:** Fases 0-1, BFF de creación/assignment/live status y geocoding autorizado para client.

**Riesgos:** exposición accidental de drivers/vehículos, duplicar solicitudes al reintentar, expectativa incorrecta de ETA.

**Criterios:** cliente solo ve sus datos; solicitud idempotente; no se expone `driver_locations`; estados y ETA se recuperan tras reconnect; notes respetan reglas.

**Tests:** cross-client/event, create online/retry, provider failure, realtime/push, EN/ES y a11y.

**Resultado:** cliente gestiona sus transfers sin depender de web.

### Fase 4 — Coordinator móvil

**Objetivo:** respuesta operativa rápida fuera del escritorio.

**Funcionalidades:** overview, transfers/attention, drivers en turno, incidencias, details, notes/rejection/quick assignment autorizados y Live Map simplificado con selected route.

**Dependencias:** Fases 1-3, DTO coordinator y map provider.

**Riesgos:** convertir móvil en dashboard saturado, demasiados markers/Realtime, acciones concurrentes con web.

**Criterios:** solo evento activo; bottom sheet útil; una ruta visible; conflictos no sobrescriben; configuración avanzada remite a web.

**Tests:** cross-event, carga con muchos drivers, route cache/cancel, concurrent coordinator update, tablet/phone.

**Resultado:** coordinador resuelve incidencias y atención esencial desde móvil.

### Fase 5 — Robustez

**Objetivo:** endurecer offline, rendimiento, batería, seguridad, observabilidad y accesibilidad.

**Funcionalidades:** outbox completo, conflict UI, Broadcast si escala lo exige, Sentry/metrics, feature flags, required update, SQLCipher migrations, accessibility audit y battery tuning.

**Dependencias:** uso real de Fases 2-4 y piloto interno.

**Riesgos:** optimizar con datos sintéticos, telemetría con PII, OTA incompatible.

**Criterios:** SLOs acordados; cero PII en logs; 24 h de pruebas degradadas; WCAG/VoiceOver/TalkBack; rollback ensayado.

**Tests:** soak, chaos network, battery profiling, security review, penetration/RLS, OTA forward/rollback.

**Resultado:** release candidate de piloto.

### Fase 6 — Publicación

**Objetivo:** piloto y publicación controlada.

**Funcionalidades:** TestFlight/Play Internal/Closed, disclosures, privacy forms, screenshots, review account, staged rollout y runbook.

**Dependencias:** Fase 5, aprobación legal, cuentas empresariales y background location declaration.

**Riesgos:** rechazo stores, credenciales review caducadas, provider quota durante evento.

**Criterios:** aprobación interna, piloto real completado, no incidentes P1, rollback operativo, stores aceptan permisos.

**Tests:** release build, pilot checklist, push/GPS real, restore/update, load provider.

**Resultado:** app pública o privada distribuida de forma soportada.

### Fase 7 — Evolución

**Objetivo:** ampliar sin comprometer la fuente de verdad.

**Candidatos:** CarPlay, navegación propia, Live Activities, cambios de hora propuestos, approximate tracking client aprobado, history de rutas con retención, analytics avanzada y automatizaciones.

**Dependencias:** métricas y aprendizaje de producción, aprobación de producto/legal/Apple.

**Riesgos:** scope creep, distracción al volante, coste de mapas y mayor superficie de privacidad.

**Criterios:** ADR por capability, APIs versionadas, rollout por flag y seguridad específica.

**Tests:** según capability; CarPlay Simulator + vehículo, navegación y driver distraction review.

**Resultado:** evolución incremental compatible con web y móvil existentes.

## 23. Backlog técnico inicial

Las tareas siguientes están diseñadas para convertirse en prompts independientes. `P0` bloquea funcionalidad; `P1` es necesaria para el primer piloto; `P2` endurece o amplía.

| ID / título                       | Descripción                                         | Áreas previstas                         | Dependencias       | Criterios de aceptación                      | Pruebas                      | Prioridad  | Riesgo   |
| --------------------------------- | --------------------------------------------------- | --------------------------------------- | ------------------ | -------------------------------------------- | ---------------------------- | ---------- | -------- |
| MOB-001 Workspace gradual         | Añadir globs de workspace sin mover Next            | `pnpm-workspace.yaml`, package scripts  | ninguna            | web instala/build igual; scopes disponibles  | frozen install, web suite    | P0         | medio    |
| MOB-002 Paquete domain            | Extraer enums/types/helpers puros con reexports web | `packages/domain`, `src/types`          | 001                | cero imports Next/DOM; web sin regresión     | typecheck + boundary test    | P0         | medio    |
| MOB-003 Paquete validation        | Separar Zod runtime-neutral                         | `packages/validation`, validation web   | 002                | inputs web/móvil iguales                     | schemas unit + web tests     | P0         | medio    |
| MOB-004 Paquete i18n              | Compartir diccionarios EN/ES y lookup               | `packages/i18n`, `messages`, `src/i18n` | 002                | claves comunes tipadas; no hardcode          | parity/i18n tests            | P0         | bajo     |
| MOB-005 API contracts             | Definir DTOs/errors/versioning                      | `packages/api-contracts`                | 002-003            | contratos sin rows DB crudas                 | compile + contract tests     | P0         | bajo     |
| MOB-006 Scaffold Expo             | Crear `apps/mobile` SDK estable + Router            | `apps/mobile`                           | 001                | dev build abre iOS/Android                   | expo-doctor/build smoke      | P0         | medio    |
| MOB-007 EAS environments          | Config dev/staging/prod sin secretos Git            | app config/EAS                          | 006                | perfiles y IDs separados                     | inspect config + secret scan | P0         | alto     |
| MOB-008 CI workspace              | Añadir lint/typecheck/tests/build móvil             | CI/scripts                              | 001-007            | PR bloquea fallos web/móvil                  | pipeline dry run             | P0         | medio    |
| MOB-009 Bearer auth BFF           | Middleware JWT, correlation id y errores            | `app/api/mobile/v1`, server services    | 005                | auth/event/role derivados server             | 401/403/cross-event tests    | P0         | alto     |
| MOB-010 Session context           | Endpoint perfil/membresías/capabilities             | BFF, contracts                          | 009                | solo eventos activos; no secretos            | roles/multi-event tests      | P0         | alto     |
| MOB-011 Harden location RPC       | Exigir turno/installation/sequence                  | nueva migration/RPC/types               | auditoría legal    | off-shift y replay rechazados                | Supabase SQL/RLS tests       | P0         | alto     |
| MOB-012 Cliente Supabase móvil    | Auth client, lifecycle y encrypted adapter          | mobile services/storage                 | 006                | refresh foreground; persist cifrado          | session lifecycle tests      | P0         | alto     |
| MOB-013 Bootstrap/guards          | Splash, restore, version, role routing              | mobile router/features                  | 010-012            | sin flash de datos/rol                       | navigation tests             | P0         | medio    |
| MOB-014 Event selector            | Resolver/guardar/invalidar evento                   | mobile auth/event                       | 010-013            | auto-entry único; revoke purge               | multi-event E2E              | P0         | medio    |
| MOB-015 Theme/i18n/a11y base      | Tokens, EN/ES, dark y primitives                    | mobile theme/components                 | 004,006            | Dynamic Type y labels base                   | component/a11y tests         | P1         | medio    |
| MOB-016 SQLite schema             | Cache cifrada, migrations y purge                   | mobile storage                          | 006,012            | WAL/SQLCipher y migration segura             | storage integration          | P0         | alto     |
| MOB-017 Query repositories        | TanStack Query y adapters tipados                   | mobile data/services                    | 005,016            | query keys aisladas por event/role           | repository tests             | P0         | medio    |
| MOB-018 Realtime coordinator      | Canales, dedupe, reconnect/refetch                  | mobile realtime                         | 012,017            | no duplicate markers/events                  | disconnect tests             | P1         | alto     |
| MOB-019 Device registration       | Schema/API token + preferences base                 | migration/BFF/mobile push               | 009                | multi-device, logout revoke                  | RLS/dedupe tests             | P1         | alto     |
| MOB-020 Push outbox/worker        | Fan-out idempotente y receipts                      | DB/server/email/push                    | 019                | retries, receipts, invalid token             | mocked provider integration  | P1         | alto     |
| MOB-021 Driver home               | Turno, vehículo, current/next                       | mobile driver/BFF                       | 013-018            | estados reales y offline snapshot            | component/E2E                | P0         | medio    |
| MOB-022 Shift controls            | Start/end RPC y permission handoff                  | mobile driver                           | 011,021            | idempotente; active transfer block           | RPC/E2E                      | P0         | alto     |
| MOB-023 Background tracking       | Task top-level, adaptive config, indicator          | mobile location/native config           | 011,016,022        | no off-shift; foreground service iOS/Android | device matrix                | P0         | muy alto |
| MOB-024 Driver transfer lifecycle | Detail y transitions RPC/BFF                        | mobile driver/server                    | 021                | secuencia existente y audit                  | lifecycle/E2E/RLS            | P0         | alto     |
| MOB-025 Driver route/navigation   | Map, geometry, external apps                        | mobile map/BFF                          | 024                | key server; target por status                | route/failure/device         | P1         | medio    |
| MOB-026 Driver incidents          | List/create/detail offline                          | mobile driver/BFF/outbox                | 017,024            | own only, idempotent                         | RLS/offline tests            | P1         | medio    |
| MOB-027 Outbox v1                 | Cola, retries, conflict y UI                        | mobile sync/storage                     | 016-017            | orden causal y no éxito falso                | airplane/conflict tests      | P0         | alto     |
| MOB-028 Client home               | Safe DTO, ETA, nearby y estado                      | mobile client/BFF                       | 017                | sin lista/location drivers                   | privacy/contract tests       | P0         | alto     |
| MOB-029 Client request            | Form, geocoding, notes, idempotent create           | mobile client/BFF                       | 003,028            | no duplicate; provider errors                | form/API/E2E                 | P0         | alto     |
| MOB-030 Client transfer detail    | Historia, cancel/notes/arrival                      | mobile client                           | 028-029            | own only; realtime/push                      | cross-client tests           | P1         | alto     |
| MOB-031 Coordinator overview      | Agregados y accesos rápidos                         | mobile coordinator/BFF                  | 017                | evento aislado y cache                       | contract/E2E                 | P1         | medio    |
| MOB-032 Coordinator Live Map      | active drivers, markers, sheet                      | mobile map/realtime/BFF                 | 018,031            | sin off-shift; una selección                 | load/realtime tests          | P1         | alto     |
| MOB-033 Selected driver route     | Polyline cache/cancel/failure                       | mobile map/BFF                          | 025,032            | una ruta; no stale response                  | request race tests           | P1         | medio    |
| MOB-034 Coordinator quick actions | Notes/reject/assignment/incidents                   | mobile coordinator/BFF                  | 031                | locks/estado/evento protegidos               | permission/conflict tests    | P1         | alto     |
| MOB-035 Observability scrubber    | Sentry/logs/métricas sin PII                        | mobile/server                           | base funcional     | payloads prohibidos ausentes                 | telemetry tests              | P1         | alto     |
| MOB-036 Required update/flags     | Config por environment/event/role                   | BFF/mobile updates                      | 009,035            | versión antigua bloqueada seguro             | version/rollback tests       | P1         | medio    |
| MOB-037 Accessibility audit       | VoiceOver/TalkBack/Dynamic Type                     | toda la app                             | UI roles           | issues críticos cero                         | automated + manual           | P1         | medio    |
| MOB-038 Battery/soak pilot        | Medir cadencias y consumo                           | tracking/observability                  | 023,035            | umbrales acordados y tuning                  | 8h device soak               | P1         | muy alto |
| MOB-039 Store compliance          | Privacy, Data Safety, screenshots, review           | docs/config/stores                      | 037-038            | submissions completas                        | release checklist            | P0 release | alto     |
| MOB-040 CarPlay discovery ADR     | Validar categoría, entitlement y alcance del spike  | docs/native spike futuro                | producción estable | decisión Apple y no bloqueo                  | simulator research           | P2         | muy alto |

Estado del cierre Driver Mobile (17 de agosto de 2026):

- `MOB-021`, `MOB-022`, `MOB-023`, `MOB-024`, `MOB-025` y `MOB-026`: completadas
  funcionalmente y validadas mediante tests, RPC remota y Development Build
  Android API 36. El seguimiento background prolongado sigue sujeto al soak de
  dispositivo real previsto en `MOB-038`; la mutación offline de incidencias se
  mantiene dentro de `MOB-027`, no de `MOB-026`.
- `MOB-019` y `MOB-020`: base funcional completada (registro/revocación,
  preferencias, outbox, entregas y worker). La entrega push real necesita
  credenciales APNs/FCM, scheduler y dispositivo físico.
- `MOB-027`: implementada en la Fase 3 con SQLite/SQLCipher, clave en SecureStore,
  cache por usuario/evento, outbox versionada, retries acotados, conflicto visible
  y purge completo en logout. La ubicación conserva su cola separada de último
  punto y nunca genera histórico GPS.

### 23.1 Primer bloque recomendado

El siguiente trabajo no es “crear pantallas”. Debe ejecutarse en este orden:

1. MOB-001 a MOB-005: workspace y contratos compartidos.
2. MOB-009 a MOB-011: frontera API y ubicación segura.
3. MOB-006 a MOB-008: shell Expo, EAS y CI.
4. MOB-012 a MOB-018: sesión, evento, storage, cache y Realtime.
5. Solo entonces MOB-021 en adelante.

### 23.2 Estado de la fase 0.1

MOB-001 a MOB-005 se implementaron el 22 de julio de 2026 manteniendo la web
Next.js en la raíz:

- `pnpm-workspace.yaml` reconoce `apps/*` y `packages/*` sin mover la web;
- `packages/domain` es la fuente canónica de tipos de dominio y
  `src/types/domain.ts` conserva un reexport temporal;
- `packages/validation` contiene los schemas Zod runtime-neutral y las rutas web
  existentes conservan reexports de compatibilidad;
- `packages/i18n` expone diccionarios, tipos y helpers puros manteniendo
  `messages/en.json` y `messages/es.json` como fuente canónica;
- `packages/api-contracts` define versionado, errores y DTOs iniciales, pero no
  implementa endpoints.

Los paquetes se compilan con una configuración sin DOM y tienen tests de
frontera contra imports de Next, React, Supabase y `server-only`. El árbol de
arquitectura futuro menciona `packages/test-utils`, pero no se crea en esta fase
porque MOB-001 a MOB-005 solo requieren los cuatro paquetes anteriores. En el
cierre de esta fase todavía no existía `apps/mobile`; se añadió posteriormente
como parte de MOB-006.

### 23.3 Estado de la fase 0.2

MOB-006 a MOB-008 se implementaron el 22 de julio de 2026 sin mover ni cambiar
el comportamiento de la aplicación Next.js:

- **MOB-006 completada:** `apps/mobile` contiene el shell Expo Router,
  navegación estructural para Auth/evento/roles/estados, primitives mínimos,
  tema del sistema y pruebas Jest + React Native Testing Library.
- **MOB-007 preparada y enlazada con EAS:** `app.config.ts` separa las
  identidades development/staging/production y `eas.json` define development,
  preview y production. El 23 de julio de 2026 se creó y enlazó el proyecto
  público `@rubencastano/veyro-mobile`; su owner y project ID no secreto quedan
  declarados en la configuración dinámica. Apple Developer, Google Play, APNs,
  FCM y los valores públicos de cada entorno siguen requiriendo configuración
  manual.
- **MOB-008 completada en el repositorio:** la CI valida web, paquetes y móvil
  con instalación frozen, TypeScript, ESLint, Prettier, Vitest/Jest,
  `expo-doctor`, resolución de config, export Android, escaneo básico de
  secretos y build Next.js con Webpack. Su primera ejecución remota queda
  pendiente del push de esta fase.

Versiones efectivas: Expo SDK 57.0.10, Expo Router 57.0.10,
Expo Dev Client 57.0.10, Expo Updates 57.0.12, React Native 0.86.2,
React 19.2.3, TypeScript 6.0.3 y Node.js 22.16.0. Son compatibles con la línea
estable SDK 57 y respetan el mínimo Node 22.13 documentado por Expo.

Desviaciones y decisiones de implementación:

- el `tsconfig` móvil extiende `expo/tsconfig.base` en vez de
  `tsconfig.shared.json`, porque la configuración compartida excluye
  deliberadamente DOM/framework globals y Expo necesita sus tipos nativos; se
  mantiene `strict: true` y no se añade un nuevo `skipLibCheck`;
- Metro usa su configuración Expo por defecto, que detecta workspaces pnpm en
  SDK 57, sin `watchFolders`, rutas absolutas ni aliases frágiles;
- CNG es la fuente de verdad y `ios/` y `android/` permanecen ignorados;
- la CI usa un export Android sin credenciales de store; el script local
  `mobile:export` valida iOS y Android;
- no se añaden Auth, Supabase, storage, Realtime, permisos, mapas ni negocio.

Riesgos abiertos: el proyecto EAS se ha enlazado inicialmente a la cuenta
personal `rubencastano` por decisión del propietario para simplificar el
arranque; antes de producción deberá transferirse a
`veyro-technologies-sl`. Los entornos EAS deben crearse antes del primer build
remoto; el entorno personalizado `staging` requiere actualmente un plan Expo
Production o Enterprise (en otro plan deberá mapearse al entorno EAS `preview`
sin cambiar la identidad staging); las credenciales de Apple/Google deben
pertenecer a la organización y cualquier cambio nativo futuro exigirá regenerar
el Development Build. Android ya dispone de un Development Build interno; iOS
sigue pendiente de tooling y credenciales Apple.

### 23.4 Estado de la fase 0.3

El primer Android Development Build se generó correctamente el 23 de julio de
2026 mediante EAS CLI 21.0.3:

- proyecto EAS conservado: `@rubencastano/veyro-mobile`;
- build ID: `4f06bc17-2630-4988-8bb8-76da10fffec5`;
- perfil y canal: `development`;
- app `0.1.0`, version code `1`, Expo SDK `57.0.0`;
- Android package: `com.veyro.app.dev`;
- distribución interna y credenciales Android gestionadas remotamente por EAS;
- runtime fingerprint:
  `3574f6b5dfc6ba69891171d6dc5294044f5ca26f`;
- artefacto APK válido con ABI física y de emulador, verificado fuera del
  repositorio y no versionado.

Durante el primer intento EAS detectó que los perfiles declaraban canales sin
`expo-updates`. Se añadió el módulo compatible con SDK 57 y la URL pública de
Updates del project ID existente. Expo Doctor requirió actualizar únicamente
`expo-dev-client` de 57.0.8 a 57.0.9. No se cambiaron owner, slug, project ID,
identidades staging/production ni dependencias de la web.

Metro arrancó en modo Development Client y respondió localmente; el export
Android resolvió Expo Router y los cuatro paquetes `@veyro/*`. El 29 de julio
de 2026 se instaló el APK validado en un emulador Android API 36 mediante
`adb`, se conectó a Metro y se completó el smoke test nativo. Bootstrap, login,
recovery, selección de evento, Driver, Client, Coordinator, Unauthorized,
Offline y Upgrade Required cargaron sin crashes; también pasaron deep linking,
navegación Back, reinicio con reconexión y adaptación light/dark. El menú del
Development Client confirmó Fast Refresh habilitado.

iOS permanece preparado pero no generado: el Mac solo tiene seleccionado
Command Line Tools y no se confirmó una cuenta Apple Developer, certificados,
provisioning profile ni dispositivo registrado. El próximo paso es instalar el
APK Android y ejecutar el checklist nativo de
`docs/MOBILE_DEVELOPMENT_BUILD.md`. Ese smoke test ya se completó; el bootstrap
real de sesión descrito por MOB-012 a MOB-014 se implementó en la fase 1.0.

### 23.5 Estado de la fase 1.0

MOB-012, MOB-013 y MOB-014 se implementaron y validaron en Android el 4 de
agosto de 2026. MOB-015
queda parcialmente cubierto por la base i18n/accesibilidad existente y MOB-017
queda parcialmente cubierto por TanStack Query en memoria, sin persistencia ni
repositories de negocio:

- un único cliente Supabase móvil tipado usa PKCE, `processLock`, sesión
  persistida y auto-refresh ligado al lifecycle y a conectividad confirmada;
- `expo-secure-store` almacena la sesión en fragmentos cifrados y falla de
  forma cerrada ante datos corruptos;
- Auth Provider restaura sesión, procesa eventos Auth sin trabajo asíncrono
  dentro del callback, ofrece login/recovery/refresh/logout y limpia todo el
  contexto privado;
- Event Provider carga perfil y membresías activas, valida la preferencia de
  evento y deriva el rol autorizado;
- Expo Router bloquea árboles incompatibles aunque se use un deep link;
- los estados de red `unknown` y `offline` no inician refresh ni consultas
  privadas; offline no autoriza datos privados desde una sesión local antigua;
- el control de versión queda preparado, pero por defecto no bloquea porque no
  existe aún una fuente remota de versión mínima;
- `packages/database-types` pasa a ser la fuente runtime-neutral del tipo
  Supabase y `src/types/database.ts` conserva un reexport compatible con la web;
- el contrato Zod de bootstrap no admite sesión, tokens ni metadata Auth.

La auditoría de RLS confirmó que `profiles`, `event_memberships`, `events` y
`organizations` permiten las lecturas mínimas de bootstrap para el usuario
autenticado. Por ello, esta fase usa Supabase directo para esos DTOs. No se
añadieron migrations, grants ni policies. MOB-009 y MOB-010 siguen pendientes
para operaciones combinadas/sensibles y no bloquean este bootstrap limitado:
transfers, ubicación, routing, assignment, métricas y agregados continuarán
pasando por el BFF/RPC correspondiente.

El esquema actual de `profiles` no contiene idioma preferido ni avatar. El DTO
móvil usa `null`, luego aplica idioma del dispositivo y finalmente inglés. Si
hay varias membresías activas para el mismo evento se conserva la precedencia
ya usada por la web: Coordinator, Driver y Client.

Se añadieron dependencias nativas (`expo-secure-store` y
`@react-native-community/netinfo`). El nuevo Android Development Build
`d85d314f-147a-425f-9942-edc45a3fe44c` finalizó en EAS, se instaló en un
emulador API 36 y cargó el bundle mediante Metro. La solicitud de recovery y el
parsing seguro del callback quedan implementados; el formulario final para
cambiar contraseña se mantiene explícitamente fuera de esta fase.

Tras aplicar las versiones patch finales de Expo SDK 57, CNG regeneró el
proyecto Android ignorado y Gradle compiló correctamente un Development Build
local con Expo 57.0.10, Expo Router/Dev Client 57.0.10 y React Native 0.86.2.
El APK se instaló en el emulador API 36 y volvió a verificar login Driver real,
resolución del evento/rol y restauración cifrada tras reinicio en frío. Ni el
APK ni los directorios nativos generados se versionan.

El smoke nativo verificó credenciales inválidas, Coordinator multievento,
Driver y Client, selección y persistencia de evento, restauración cifrada tras
reinicio en frío, logout, recovery genérico, reconexión offline y light/dark.
Durante la prueba se corrigieron dos incompatibilidades detectadas en runtime:
los contratos aceptan ahora offsets ISO válidos de PostgreSQL `timestamptz`, y
el bootstrap vuelve a aplicar su destino cuando recupera foco. El APK firmado
por EAS quedó fuera del repositorio.

La arquitectura, matriz directa/BFF, seguridad, pruebas y acciones manuales de
Supabase se documentan en `docs/mobile/MOBILE_AUTH_BOOTSTRAP.md`.

## 24. Decisiones arquitectónicas (ADRs iniciales)

### ADR-001 — Monorepo gradual

**Contexto:** web funcional en raíz y necesidad de compartir contratos. **Opciones:** repo separado; mover web de inmediato; workspace gradual. **Ventajas de la decisión:** cambios atómicos, una CI, menor riesgo de deploy. **Inconvenientes:** estructura temporal asimétrica. **Decisión:** añadir `apps/mobile`/`packages` sin mover Next inicialmente. **Consecuencias:** cualquier traslado a `apps/web` será una ADR/tarea separada.

### ADR-002 — Expo Router

**Contexto:** tres árboles de rol y muchos deep links. **Opciones:** React Navigation configurado manualmente; Expo Router. **Ventajas:** rutas tipables, layouts y deep links alineados con Expo. **Inconvenientes:** convenciones file-based y upgrades ligados a Expo. **Decisión:** Expo Router estable, evitando APIs experimentales. **Consecuencias:** dominio y services no pueden depender de nombres físicos de rutas.

### ADR-003 — Acceso híbrido Supabase + BFF

**Contexto:** RLS existente, pero Server Actions usan cookies/secrets/service role. **Opciones:** Supabase directo para todo; API para todo; híbrido. **Ventajas:** menor latencia Realtime/lecturas y máxima protección de operaciones sensibles. **Inconvenientes:** dos adapters y disciplina contractual. **Decisión:** híbrido según matriz 8.1. **Consecuencias:** repositories ocultan canal y tests de contrato evitan divergencias.

### ADR-004 — Estado local mínimo

**Contexto:** Auth/evento/cache/Realtime pueden producir estados duplicados. **Opciones:** Redux/Zustand global; contexts; query cache + local. **Ventajas:** una fuente por categoría y menos boilerplate. **Inconvenientes:** una feature futura compleja podría exigir store. **Decisión:** TanStack Query para servidor, contexts para Auth/Event/Theme, local para UI; Zustand solo con ADR posterior. **Consecuencias:** prohibido copiar entities remotas a un store global.

### ADR-005 — TanStack Query

**Contexto:** listas, Realtime, offline y refetch lifecycle. **Opciones:** estado manual; SWR; TanStack Query. **Ventajas:** cache keys, retries, mutations y persistencia maduras. **Inconvenientes:** configuración cuidadosa con Realtime. **Decisión:** TanStack Query. **Consecuencias:** `RealtimeCoordinator` parchea/invalida; no hay segundo cache.

### ADR-006 — SQLite cifrado y outbox explícito

**Contexto:** transfers/notes/contacto son sensibles y la cobertura es irregular. **Opciones:** AsyncStorage, SQLite plano, SQLCipher. **Ventajas:** consultas/transacciones, cifrado y migrations. **Inconvenientes:** native config, clave y testing más complejos. **Decisión:** Expo SQLite + SQLCipher, key SecureStore. **Consecuencias:** development builds obligatorios y plan de migraciones local.

### ADR-007 — MapLibre Native detrás de adapter

**Contexto:** markers/polylines en iOS/Android sin reutilizar renderer web y sin una API de mapa de pago. **Opciones:** expo-maps, react-native-maps, MapLibre. **Ventajas:** renderer abierto, soporte cross-platform y estilos independientes del proveedor. **Inconvenientes:** requiere Development Build y la instancia pública no ofrece SLA. **Decisión:** MapLibre Native con OpenFreeMap Liberty detrás de adapter. **Consecuencias:** Routing sigue server-side; los tiles pueden migrarse a infraestructura propia sin tocar dominio.

### ADR-008 — Tracking ligado a turno

**Contexto:** privacidad y Live Map dependen del turno. **Opciones:** tracking al login; manual independiente; automático por turno. **Ventajas:** modelo comprensible, mínimo dato y coherencia operacional. **Inconvenientes:** permisos/OS pueden dejar turno activo sin tracking. **Decisión:** iniciar tras turno + permiso, detener al cerrar; indicador/degraded state. **Consecuencias:** RPC location debe exigir turno activo y coordinator detecta stale.

### ADR-009 — Expo Push Service inicial

**Contexto:** no hay push actual y se necesitan iOS/Android. **Opciones:** Expo Push; APNs/FCM directos; proveedor tercero. **Ventajas:** integración rápida, sin coste de envío y migrable. **Inconvenientes:** límite 600/s, sin SLA y dependencia adicional. **Decisión:** Expo Push detrás de `PushProvider`. **Consecuencias:** tickets/receipts/outbox son obligatorios; migración directa posible.

### ADR-010 — Compartir contratos, no componentes web

**Contexto:** React DOM/Tailwind no son portables. **Opciones:** intentar universalizar UI; duplicar todo; compartir tokens/dominio. **Ventajas:** UI realmente nativa sin duplicar reglas. **Inconvenientes:** dos component libraries. **Decisión:** compartir tipos, schemas, i18n y tokens; componentes separados. **Consecuencias:** parity tests de comportamiento, no snapshots visuales cruzados.

### ADR-011 — Traducciones compartidas

**Contexto:** diccionarios EN/ES propios ya existen. **Opciones:** nueva librería móvil/diccionarios; paquete común. **Ventajas:** misma terminología y push consistente. **Inconvenientes:** algunas claves web/mobile serán específicas. **Decisión:** paquete común con namespaces `common`, `domain`, `web`, `mobile`. **Consecuencias:** CI valida paridad y ausencia de hardcoded strings.

### ADR-012 — Validación compartida y autoridad server-side

**Contexto:** UX necesita validar antes de red y seguridad debe validar después. **Opciones:** Zod solo cliente; solo servidor; schemas compartidos. **Ventajas:** mensajes tempranos y contratos coherentes. **Inconvenientes:** refinements server-only requieren segunda capa. **Decisión:** Zod portable para shape/rangos; autorización y estado en servidor. **Consecuencias:** pasar schema móvil nunca garantiza permiso.

### ADR-013 — Módulos nativos mediante CNG/config plugins

**Contexto:** SQLCipher, background location y futuro CarPlay requieren native config. **Opciones:** Expo Go/managed sin native; bare inmediato; development build+CNG. **Ventajas:** nativo cuando se necesita sin mantener proyectos manualmente al principio. **Inconvenientes:** builds más lentas y config plugins. **Decisión:** development builds desde Fase 0 y CNG. **Consecuencias:** toda native change requiere preview binary; OTA no basta.

### ADR-014 — CarPlay diferido

**Contexto:** entitlement/revisión y UI de conducción tienen requisitos propios. **Opciones:** implementarlo junto al driver; ignorarlo; preparar services y diferir UI. **Ventajas:** app principal estable y arquitectura reutilizable. **Inconvenientes:** integración futura seguirá requiriendo Swift/nativo. **Decisión:** preparar contratos, no implementar hasta Fase 7. **Consecuencias:** ninguna pantalla actual depende de CarPlay; solicitar entitlement con un caso real.

## 25. Matriz de riesgos

| Riesgo                                   | Probabilidad | Impacto  | Mitigación                                                           | Fase  |
| ---------------------------------------- | ------------ | -------- | -------------------------------------------------------------------- | ----- |
| Background iOS se suspende/force-quit    | alta         | alto     | disclosure, stale state, relaunch/reconcile, device tests            | 2/5   |
| Restricciones Android foreground service | alta         | alto     | inicio foreground, permisos incrementales, manifest/policy correctos | 2/6   |
| Rechazo App Store/Play por location      | media        | muy alto | justificar core feature, privacy, vídeo y piloto                     | 0/6   |
| Consumo de batería                       | alta         | alto     | frecuencia adaptativa, distance filter, profiling real               | 2/5   |
| Cobertura deficiente                     | alta         | alto     | cache cifrada, outbox, idempotencia y UX pending                     | 2/5   |
| Conflictos offline                       | media        | alto     | expected version, locks y resolución explícita                       | 2-5   |
| Duplicar lógica web/móvil                | media        | alto     | paquetes puros, BFF que reutiliza services, contract tests           | 0-4   |
| RLS insuficiente al abrir acceso móvil   | media        | muy alto | tests por rol/evento, grants mínimos, RPCs                           | 0-6   |
| Service key/provider secret en bundle    | baja         | crítico  | allowlist env, secret scan, BFF obligatorio                          | todas |
| Push no entregado/duplicado              | media        | medio    | outbox, dedupe, receipts y Realtime/refetch                          | 1-5   |
| Coste/cuota mapas/routing                | media        | alto     | adapter, cache, quotas, alertas y presupuesto                        | 2-6   |
| Postgres Changes no escala con location  | media        | alto     | filtros, benchmark y migración a Broadcast                           | 4/5   |
| Dependencia nativa rompe Expo upgrade    | media        | medio    | SDK estable, CNG, development builds, upgrade cadence                | 0-6   |
| CarPlay no obtiene entitlement           | alta         | medio    | discovery/Apple approval antes de desarrollo                         | 7     |
| Estados transfer desincronizados         | media        | muy alto | RPC state machine, Realtime + refetch, outbox causal                 | 2-5   |
| Dos dispositivos envían ubicación        | media        | alto     | installation claim + sequence/freshness                              | 2     |
| Telemetría captura PII                   | media        | muy alto | scrubber/test/allowlist y DPA                                        | 5     |
| Vehicle/client DTO filtra datos internos | media        | alto     | DTO explícito, privacy tests, no ampliar RLS                         | 3     |
| OTA incompatible con binary              | baja         | alto     | runtime fingerprint, staged rollout y rollback                       | 5/6   |
| Cambio de proveedor geocoding público    | media        | medio    | mantener provider server-side y no acoplar UI                        | 3     |

## 26. Criterios globales de preparación y finalización

### Definition of Ready para una feature móvil

- contrato/estado existe o tiene migration/RPC diseñada;
- roles/evento/ownership documentados;
- comportamiento online/offline y conflicto definido;
- telemetría sin PII definida;
- strings EN/ES y a11y considerados;
- no requiere un secreto en el cliente;
- tests de aceptación identificados.

### Definition of Done

- web no presenta regresiones;
- unit/integration/component/E2E correspondientes pasan;
- RLS/cross-event/cross-client verificados;
- offline/reconnect y error provider probados;
- dispositivos reales iOS/Android probados cuando hay capacidad nativa;
- no hay datos sensibles en logs/cache no cifrada/push lock screen;
- docs/ADR/contratos actualizados;
- rollout/rollback disponible.

## 27. Referencias del repositorio

Fuentes de verdad principales auditadas:

- `package.json`, `tsconfig.json`, `pnpm-workspace.yaml`.
- `src/types/domain.ts` y `src/types/database.ts`.
- `src/features/auth/guards.ts`, `src/features/auth/actions.ts`.
- `src/features/event-context/server.ts` y `actions.ts`.
- `src/features/operations/actions.ts`, `queries.ts`, `automatic-assignment.ts`.
- `src/features/operations/live-map.ts`, `live-route-server.ts`, `client-transfer-live-status-server.ts`.
- `src/features/operations/driver-shifts.ts`, `driver-arrival.ts`, `transfer-rejection.ts`, `transfer-notes.ts`.
- `src/lib/assignment-engine/`.
- `src/features/geocoding/` y `src/features/operations/routing-provider-server.ts`.
- `src/components/realtime-refresh.tsx`.
- `src/i18n/` y `messages/en.json`, `messages/es.json`.
- `src/features/email/service.ts`.
- `supabase/migrations/20260629120000_initial_schema.sql` y migraciones posteriores hasta `20260722140000_transfer_notes_workflow.sql`.
- tests de `tests/auth`, `tests/assignment-engine`, `tests/geocoding`, `tests/operations`, `tests/email`, `tests/i18n` y `tests/ui`.

## 28. Referencias oficiales y supuestos temporales

Consultadas el 22 de julio de 2026; deben revalidarse al iniciar implementación porque SDKs y policies cambian:

- [Expo SDK reference](https://docs.expo.dev/versions/latest/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/)
- [Expo TaskManager](https://docs.expo.dev/versions/latest/sdk/task-manager/)
- [Expo Notifications](https://docs.expo.dev/push-notifications/overview/)
- [Expo Push FAQ](https://docs.expo.dev/push-notifications/faq/)
- [Expo SQLite y SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [Expo Updates](https://docs.expo.dev/versions/latest/sdk/updates/)
- [Supabase Auth con React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Supabase native deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
- [Supabase Broadcast](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
- [Android location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- [Android background location](https://developer.android.com/develop/sensors-and-location/location/background)
- [Android foreground service restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)
- [Google Play background location policy](https://support.google.com/googleplay/android-developer/answer/9799150)
- [Apple background location](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background)
- [Apple efficient location](https://developer.apple.com/documentation/xcode/accessing-the-device-s-location-efficiently)
- [Apple CarPlay](https://developer.apple.com/carplay/)
- [Apple CarPlay HIG](https://developer.apple.com/design/human-interface-guidelines/carplay/)
- [MapLibre React Native with Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo/)
- [OpenFreeMap quick start](https://openfreemap.org/quick_start/)
- [TomTom Routing API](https://developer.tomtom.com/routing-api/documentation/tomtom-maps/calculate-route)

## 28.1. Estado de implementación de Driver Mobile

Implementado en la rama `feature/mobile-driver-complete` con Expo 57.0.14,
React Native 0.86.2, Expo Router 57.0.14, Expo Location/TaskManager 57.0.11,
Expo Notifications 57.0.12 y MapLibre React Native 11.3.6.

La fase añade recuperación completa, Home Driver, turnos mediante RPC existente,
transfers paginados y detalle, comandos de lifecycle server-side, incidencias,
Realtime acotado, tracking background sin histórico, installation/sequence,
último punto offline, mapa/ruta/ETA mediante BFF, navegación externa y base push
con outbox. La migración fuente es
`20260817160212_mobile_driver_operations.sql`.

Android API 36 compiló mediante CNG/Gradle y cargó datos Driver reales en el
Development Build. El 17 de agosto de 2026 se completó un smoke nativo con
sesión y evento restaurados, start/end shift, permisos, tracking y actualización
remota de `driver_locations`; Home, transfer detail, ciclo completo
`assigned -> completed`, incidencia, Service Map MapLibre/OpenFreeMap, ruta azul,
ETA, selector de navegación externa y conservación de la última ubicación. El
mapa devolvió una ETA observada de 20 minutos en esa ejecución y no mostró blank
screen ni crash. Los permisos nativos incluyen background location y foreground
service.

La RPC se probó también contra Supabase para off-shift, punto válido, replay,
segunda instalación, coordenadas inválidas y timestamps futuro/caducado. Los
fixtures temporales del smoke se eliminaron y el estado previo se restauró. El
bloqueo de end shift con transfer activo queda verificado por RPC y tests; no se
creó un segundo fixture remoto después de que la operación adicional no fuese
autorizada. Expo Doctor y export Android/iOS pasan. iOS físico,
batería/background prolongado, entrega push real y pérdida de red prolongada
siguen siendo validaciones de dispositivo, no afirmaciones de esta fase.

Los advisors de Supabase mantienen avisos históricos de rendimiento y el aviso
de leaked-password protection desactivado. Las RPC móviles `SECURITY DEFINER`
son endpoints intencionales para `authenticated`: fijan `search_path`, revocan
`PUBLIC`/`anon` y validan `auth.uid()`, membership, evento, ownership, turno y
estado dentro de PostgreSQL. Las tablas privadas de receipts/outbox/deliveries
mantienen RLS sin policies de usuario y grants exclusivos a `service_role`.

La auditoría de producción mantiene dos avisos `high` sobre
`image-size@2.0.2`, dependencia transitiva de Expo/Metro. El advisory señala
`2.0.3` como versión corregida, pero esa versión no está publicada en el
registro a fecha de esta validación. No se fuerza una resolución inexistente:
debe actualizarse Expo/Metro o añadirse el parche oficial cuando esté
disponible. Los avisos transitivos corregibles de `js-yaml` y `nanoid` quedan
resueltos mediante overrides compatibles del workspace.

El dispatcher push requiere invocar
`POST /api/internal/mobile-notifications` con `CRON_SECRET`. Vercel Hobby no
ofrece frecuencia suficiente para alertas operativas; producción debe usar un
scheduler protegido o un plan compatible. Los documentos operativos viven en
`docs/mobile/MOBILE_DRIVER_*.md`.

## 28.2. Estado de implementación Client, Coordinator y robustez compartida

La Fase 3 implementa `MOB-027` a `MOB-034` en la rama
`feature/mobile-client-coordinator`. El estado funcional incluye:

- Client Home, request idempotente, listas paginadas, detalle seguro, timeline
  público, notes con control de versión, cancelación server-side, ETA, Realtime
  y push sin acceso directo a `driver_locations`;
- Coordinator Light con overview, transfers operativos, incidencias, Drivers,
  Live Map MapLibre/OpenFreeMap, actividad/freshness y una ruta seleccionada
  obtenida mediante `RoutingProvider` server-side;
- cache privado y outbox general en `expo-sqlite` con SQLCipher, clave en
  SecureStore, migrations locales, estados de retry/conflicto y purge en logout;
- política de versión server-side (`supported`, `recommended`, `required`) por
  plataforma y comparación semántica testeada;
- push para los tres roles, deep links con revalidación de Auth/evento/recurso y
  reconciliación de tickets/receipts de Expo.

Estado del backlog al 24 de agosto de 2026:

- `MOB-027`, `MOB-028`, `MOB-029`, `MOB-030`, `MOB-031`, `MOB-032`, `MOB-033`
  y `MOB-034`: implementados, cubiertos por tests y validados en un Development
  Build Android API 36. La validación nativa recorrió Client Home/Request/
  Transfers/Detail/Profile, Coordinator Overview/Live Map/Transfers/Incidents/
  Drivers, selección de Driver con ruta y ETA, cambio de usuario con purge y
  regresión Driver con restauración de turno, tracking y mapa de servicio.
- Stack efectivo de esta validación: Expo 57.0.16, Expo Router 57.0.16,
  React Native 0.86.2, Expo SQLite 57.0.1 con SQLCipher, Expo Notifications
  57.0.14, Expo Location/TaskManager 57.0.13, Expo Updates 57.0.17 y MapLibre
  React Native 11.3.6.
- El build nativo local compiló e instaló el APK de desarrollo. La prueba remota
  confirmó un nuevo current-location upsert del Driver con sequence monotónica y
  cero pares duplicados `event_id + driver_id`.

La migración `20260824120000_mobile_client_coordinator_notifications.sql`
añade únicamente productores de outbox Client/Coordinator. Sus funciones
`SECURITY DEFINER` usan `search_path` vacío, referencias de esquema explícitas y
no tienen permiso de ejecución para `PUBLIC`, `anon` ni `authenticated`.

La operación principal no espera al proveedor push. Producción todavía debe
configurar un scheduler protegido para
`/api/internal/mobile-notifications`; Vercel Hobby no ofrece una frecuencia
operativa suficiente. La entrega APNs/FCM real, el soak offline/background
prolongado, el recorrido humano request-to-completion con tres dispositivos y
la ejecución nativa iOS se registran como validaciones externas, no como éxitos
implícitos de los tests automatizados y del smoke Android de un dispositivo.

Documentación operativa:

- `docs/mobile/MOBILE_CLIENT.md`
- `docs/mobile/MOBILE_COORDINATOR.md`
- `docs/mobile/MOBILE_OFFLINE_SYNC.md`
- `docs/mobile/MOBILE_PUSH_NOTIFICATIONS.md`

## 28.3 Estado de cierre funcional y QA base

La Fase 4 se ejecutó el 24 de agosto de 2026 desde `709fb95` en
`feature/mobile-functional-completion`. No amplía el producto ni cambia su
arquitectura: inventaría, prueba, corrige y documenta el alcance Driver, Client,
Coordinator Light y la infraestructura compartida.

Resultados arquitectónicos relevantes:

- las acciones críticas web/móvil comparten servicios server-side; en concreto,
  la resolución de incidencias ya no mantiene dos implementaciones de reglas;
- los reads BFF tienen timeout móvil acotado y la persistencia SQLCipher se
  realiza sin bloquear la entrega de una respuesta de red válida;
- el formulario Client usa locations aprobadas del evento y conserva draft
  cifrado e idempotencia sin duplicar geocoding ni escribir `transfers`;
- Coordinator incorpora detalle operativo de Driver y estados de error/empty/
  loading consistentes sin crecer hacia administración desktop;
- el estado de tracking Android usa el estado nativo de Expo Location. La mera
  persistencia de un registro TaskManager no vuelve a considerarse tracking
  activo después de un force-stop.

El Development Build Android API 36 recorrió Auth y logout de los tres roles,
selector multi-evento, Client Home/Request/Transfers/Detail, Coordinator
Overview/Live Map/Transfers/Incidents/Drivers y Driver shift/permissions/
tracking/restart/GPS/end-shift. La fila current location se actualizó mediante
la RPC segura y se conservó al terminar el turno.

La evidencia completa y sus límites viven en:

- `docs/mobile/MOBILE_FEATURES.md`;
- `docs/mobile/MOBILE_FUNCTIONAL_AUDIT.md`;
- `docs/mobile/MOBILE_FINAL_TEST_MATRIX.md`;
- `docs/mobile/MOBILE_FUNCTIONAL_COMPLETION.md`.

No se declaran como aprobados el smoke nativo iOS, el soak físico Android, la
entrega real APNs/FCM, el scheduler de producción ni la auditoría física de
accesibilidad. Son bloqueos externos explícitos para Production QA.

### 28.5 Base visual móvil (31 de agosto de 2026)

La Fase 5 consolida tokens light/dark, tipografía, controles, estados, headers,
tabs, formularios y mapas sin modificar contratos, permisos ni lógica operativa.
La referencia visual no introduce funcionalidades ni datos nuevos.

Convenciones: `docs/mobile/MOBILE_DESIGN_SYSTEM.md`. Evidencia y pendientes:
`docs/mobile/MOBILE_UI_UX.md`. Expo 57.0.18 / React Native 0.86.3 ya están
alineados: Doctor 20/20, exports Android/iOS y nuevo build Android local correctos;
audit sin vulnerabilidades. No se amplían comandos de Home ni flujos operativos.
La recuperación de archivos iCloud quedó resuelta. La regresión focalizada de
los tres roles, QA visual Android, 266 tests Vitest y 147 tests Jest pasan;
también TypeScript, ESLint y build Webpack. La publicación exige una PR protegida
con validate y Vercel aprobados. La siguiente fase es QA física, incluidos iOS
nativo, entrega push y preparación para producción; no se declara ya validada.

## 29. Conclusión ejecutiva

Veyro ya tiene un núcleo web y backend suficientemente rico para una app única por roles. El principal trabajo arquitectónico no es replicar pantallas: es convertir los casos de uso protegidos por cookies/Server Actions en contratos móviles Bearer, endurecer la escritura de ubicación para turno activo, añadir push/outbox y extraer únicamente código neutral.

La secuencia recomendada es: contratos y seguridad -> shell Expo y sesión -> infraestructura offline/Realtime -> driver -> client -> coordinator simplificado -> robustez -> publicación. Esta secuencia reduce el riesgo de construir una UI atractiva sobre fronteras de seguridad o sincronización incompletas.

La arquitectura propuesta preserva una única fuente de verdad, permite operar con conectividad irregular, limita la exposición de ubicación y deja abierta la evolución a CarPlay sin imponer hoy una dependencia nativa prematura.
