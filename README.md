# Mercadere — Crónicas del Egeo ARPG

Juego web/móvil **ARPG vista aérea (2.5D oblicua)** inspirado en la estética mediterránea clásica de *Titan Quest*, combinando combate mítico, mercados dinámicos entre islas, crafteo profundo y construcción de estructuras en tiempo real.

Funciona 100% con **HTML5 Canvas + ES Modules nativos (sin paso de build)**, listo para abrir en móvil, navegador o GitHub Pages.

## Características principales

- **Gráficos 2.5D estilo Titan Quest (vista de arriba):**
  - Terreno mediterráneo pre-renderizado en offscreen canvas (costas orgánicas, acantilados, plazas de mármol del Ágora, calzadas empedradas, flores silvestres y muelles).
  - Sombras direccionales proyectadas, ruinas dóricas, olivos y cipreses con balanceo, vetas minerales brillantes, héroe hoplita con capa animada, escudo y armas visibles según equipamiento.
  - Ciclo día/atardecer/noche con iluminación cálida de antorchas, forjas y braseros construidos por el jugador.
- **Combate ARPG y Progresión:**
  - Enemigos míticos en zonas salvajes (*Jabalí de Erimanto*, *Sátiro Saqueador*, *Hoplita Esqueleto*, *Coloso de Obsidiana*).
  - Movimiento híbrido: clic/toque en el terreno (estilo ARPG), teclado (`WASD`/Flechas) y joystick táctil.
  - Ataque cuerpo a cuerpo con arcos de espada, habilidad **Torbellino de Bronce** (`2`), pociones rápidas (`1`), puntos de maestría (`Fuerza`, `Vitalidad`, `Comercio`) y botín de monstruos.
- **Mercados Dinámicos:**
  - 4 islas con biomas y economías propias, ciclos económicos, eventos de noticias, historial gráfico (*sparklines* SVG), compra/venta rápida y sugerencias de arbitraje.
- **Sistema de Crafteo y Forja:**
  - Refinado de materiales, forja de armas y armaduras equipables, alquimia de pociones, mercancías de lujo para exportación y mejoras de herramientas y barco.
- **Construcción en Vivo en el Mapa:**
  - Colocación libre con vista previa holográfica y validación de colisiones: **Puesto de Bazar** (oro diario), **Forja del Artesano**, **Almacén de Mármol** (+bodega), **Atalaya de Bronce** (defensa con flechas), **Templo de Asclepio** (aura curativa), **Taller de Producción**, **Parcela Irrigada** y **Brasero Olímpico**.

## Arquitectura del proyecto

```text
Mercadere/
├── index.html                  # Estructura semántica, HUD ARPG y modales
├── manifest.json               # Manifiesto PWA
├── sw.js                       # Service Worker
├── assets/
│   └── icon.svg                # Emblema de bronce del juego
├── css/
│   ├── tokens.css              # Paleta bronce/mármol/pergamino y tipografía (Cinzel + Inter)
│   ├── base.css                # Reset, botones de bronce, etiquetas y notificaciones
│   ├── hud.css                 # Placa del héroe, barras HP/EN/XP, barra de acciones y controles móviles
│   └── modals.css              # Paneles de mercado, crafteo, construcción, personaje y carta náutica
└── src/
    ├── main.js                 # Arranque limpio y bucle principal
    ├── config/
    │   └── constants.js        # Parámetros de mundo, combate, cámara y balance
    ├── data/
    │   ├── items.js            # Recursos, refinados, lujo, consumibles, armas, armaduras y barco
    │   ├── recipes.js          # Recetas de crafteo
    │   ├── buildings.js        # Catálogo de estructuras construibles
    │   ├── enemies.js          # Enemigos míticos y tablas de botín
    │   ├── islands.js          # 4 islas mediterráneas con biomas, NPCs, ruinas y zonas
    │   └── quests.js           # Misiones progresivas del Gremio
    ├── core/
    │   ├── eventBus.js         # Bus de eventos desacoplado
    │   ├── state.js            # Estado global, estadísticas RPG derivadas y guardado JSON
    │   ├── audio.js            # Sintetizador Web Audio (combate, forja, construcción, monedas)
    │   └── input.js            # Joystick multitouch, teclado, atajos y clic/toque en canvas
    ├── systems/
    │   ├── economy.js          # Simulación de mercado, ciclos e ingresos de construcciones
    │   ├── crafting.js         # Lógica de crafteo, equipamiento y mejoras
    │   ├── building.js         # Modo construcción en vivo, mejoras, demolición y recolección
    │   ├── combat.js           # IA enemiga, combate cuerpo a cuerpo, torbellino y flechas de atalaya
    │   └── world.js            # Movimiento, colisiones, recolección, cultivos y regeneración
    ├── render/
    │   ├── textures.js         # Generador procedural offscreen del terreno y plazas
    │   ├── sprites.js          # Sprites 2.5D del héroe, enemigos, NPCs, ruinas y recursos
    │   ├── structures.js       # Arquitectura clásica, construcciones y fantasma de obra
    │   ├── effects.js          # Aros rúnicos, tajos, proyectiles, partículas y luz nocturna
    │   └── renderer.js         # Cámara, ordenamiento por profundidad (Y-sort) y minimapa
    └── ui/
        ├── uiManager.js        # Orquestador de modales, pesca, navegación y eventos UI
        ├── hudView.js          # Actualización del HUD superior e inferior
        ├── modalMarket.js      # Mercado con sparklines SVG
        ├── modalCraft.js       # Mesa de crafteo, forja y astillero
        ├── modalBuild.js       # Catálogo de obras y gestión de edificios construidos
        ├── modalCharacter.js   # Hoja del héroe, maestrías, armería e inventario
        ├── modalMap.js         # Carta náutica interactiva del Egeo
        └── modalQuests.js      # Misiones del Gremio, crónica económica y guardado
```
