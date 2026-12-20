# Riesgos ambientales: modelo, fuentes y límites

Módulo de eventos del polo sur lunar: impactos de meteoritos, sismos lunares, deslizamientos en pendientes y tormentas de radiación solar. Los eventos son **probabilísticos y reproducibles**: cada sitio y cada año generan siempre los mismos eventos (una semilla por sitio, año y sismo), así que un enlace compartido no cambia.

Cada cifra de `web/src/hazards/hazardModel.js` está marcada como **[fuente]** (publicada) o **[supuesto]** (elección del modelo, sin catálogo que la respalde). Este documento dice de dónde sale cada una.

## Qué se modela

| Riesgo | Cómo se genera | Efecto en la escena |
|---|---|---|
| Impacto de meteorito | Proceso de Poisson sobre el área del terreno del sitio; diámetro con ley de potencias | Trayectoria, destello, cráter y onda de choque que queda en el suelo |
| Sismo lunar (someros) | Proceso de Poisson en toda la Luna; magnitud Gutenberg-Richter; posición uniforme sobre la esfera | Vibración de la cámara según magnitud y distancia |
| Deslizamiento | Lo dispara un sismo a menos de 50 km, con probabilidad que crece con la magnitud; solo en terreno con pendiente ≥ 25° | Partículas que bajan por la pendiente real |
| Tormenta de radiación (SEP) | Proceso de Poisson en toda la Luna; nivel S1–S5 según la escala de la NOAA | Sin efecto 3D: aparece como aviso en la tarjeta. No cambia la luz del Sol |

## Fuentes

- **Impactos:** Speyerer, E. J. et al. (2016). *Quantifying crater production and regolith overturn on the Moon with temporal imaging*. Nature. [doi:10.1038/nature19829](https://doi.org/10.1038/nature19829). Con imágenes LRO antes y después detectan 222 cráteres nuevos (de 3 a 43 m) y estiman unos **180 cráteres de 10 m o más por año** en toda la Luna. Presentación de la NASA: https://www.nasa.gov/press-release/goddard/2016/lro-lunar-cratering
- **Sismos someros:** 28 eventos en los 8 años de las estaciones del Apollo (Nakamura, citado en NASA NTRS, https://ntrs.nasa.gov/api/citations/19930008250/downloads/19930008250.pdf), más 46 nuevos en el catálogo revisado de Onodera, K. (2024), *Journal of Geophysical Research: Planets* 129, e2023JE008153, [doi:10.1029/2023JE008153](https://doi.org/10.1029/2023JE008153). Total 74 en 8 años: **9,25 al año**.
- **Ley de magnitudes:** b ≈ 0,97 con el catálogo completo por encima de magnitud 2,9 (*Seismicity on Tidally Active Solid-Surface Worlds*, arXiv:1811.06536).
- **Tormentas solares:** escala S de la NOAA (SWPC). Promedio por ciclo solar de 11 años, contando eventos de al menos ese nivel: S1 ≈ 40, S2 ≈ 20, S3 ≈ 10, S4 ≈ 3, S5 < 1. Fuente: Bureau of Meteorology, *Significant space weather events – Occurrence Statistics* (2021). Comprobación: arXiv:1502.03090 cuenta 78 eventos ≥ 10 pfu entre 1996 y 2011, unos 4,9 al año, en línea con el promedio.

## Supuestos (marcados en el código)

- **Pendiente de la ley de tamaños de impactos:** se supone N(≥D) ∝ D⁻² (pendiente habitual en cráteres pequeños). El catálogo de Speyerer solo cubre de 3 a 43 m.
- **Cráter:** radio de 0,6 veces el diámetro del impactor. Es solo visual.
- **Sismos:** límite superior de magnitud 5,5.
- **Deslizamientos:** no hay catálogo de deslizamientos en la Luna. La probabilidad de que un sismo M4 dispare uno dentro de 50 km (2 %, creciente ×10 por unidad de magnitud) y la pendiente de 25° son supuestos. Es la parte menos segura del modelo: podría estar equivocada por varios órdenes de magnitud.
- **Duración de las tormentas:** de 1 día (S1) a 4 días (S5).
- **S5:** el dato es "menos de 1 por ciclo"; se usa 0,5.

## Resultados (2026–2030, 5 años)

Con los terrenos reales de los sitios (cifras de la función `hazardSummary`):

| Riesgo | Tasa por año | Probabilidad de al menos uno en 5 años |
|---|---|---|
| Impacto ≥ 3 m en un sitio de ~25 km² | 1,3 × 10⁻³ | ≈ 0,7 % |
| Sismo M ≥ 3,5 en cualquier punto de la Luna | ≈ 2,4 | ≈ 100 % |
| Tormenta S1 o más | ≈ 3,6 | ≈ 100 % |
| Tormenta S3 o más | ≈ 0,9 | ≈ 99 % |
| Tormenta S4 o más | ≈ 0,27 | ≈ 74 % |
| Tormenta S5 | ≈ 0,045 | ≈ 20 % |
| Deslizamiento en el sitio | 10⁻⁸ a 10⁻⁵ | < 0,01 % |

Lectura: en la escala de la app, los impactos y los deslizamientos casi nunca ocurren. Los sismos y las tormentas son frecuentes. Por eso la tarjeta muestra la probabilidad y deja el botón **Ver un ejemplo** para ver cómo se ven los impactos y los deslizamientos.

## Límites

- Son **tasas promedio**, no pronósticos. Un año real puede tener muchos más o muchos menos eventos.
- **Impactos:** el modelo cuenta solo los cráteres. Speyerer et al. observaron además unos 47 000 cambios pequeños (*splotches*) de impactos secundarios, que no se representan.
- **Sismos:** el catálogo es pequeño (74 eventos), y la magnitud de cuerpo no es la misma que la magnitud de momento.
- **Deslizamientos:** dependen del supuesto de la sección anterior.
- **Tormentas:** son promedios de ciclo. La fase del ciclo de 2026–2030 no está incluida; el parámetro `solarActivity` (1 = promedio) permite escalarlas.
- **Ubicación:** el punto del sitio es el centro del DEM, no un punto de aterrizaje concreto.
- **Radiación:** el efecto sobre equipos y astronautas no se representa; no cambia la luz del Sol.

## Cómo recalibrar

Todas las cifras están en `RATES` (`web/src/hazards/hazardModel.js`). Al cambiarlas, `npm --prefix web test` recalcula las pruebas de `hazardModel.test.js` y `hazardSchedule.test.js`; algunas comprueban rangos (por ejemplo, unos 9 sismos al año), así que una cifra fuera de rango se nota.

## Modo demostración

Un interruptor de la tarjeta (apagado por defecto) multiplica las tasas para que los eventos raros aparezcan en la línea de tiempo: impactos ×1 000 (`DEMO_FACTORS.meteor`) y deslizamientos ×10⁵ con un radio de disparo de 1 000 km en vez de 50 km (`DEMO_FACTORS.landslide`, `DEMO_FACTORS.landslideRadiusKm`). Las tormentas y los sismos no cambian.

**Las cifras de este modo no son probabilidades reales.** La tarjeta lo indica cada vez que está activo. Sirve para ver cómo se ven los eventos, no para planificar.
