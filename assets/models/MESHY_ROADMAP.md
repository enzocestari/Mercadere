# Hoja de Ruta 3D — Meshy.ai (Mercadere ARPG)

Guía ordenada por prioridad visual para ir sumando modelos `.glb` desde Meshy.ai al proyecto.
Todos los `.glb` subidos al Drive se optimizan automáticamente (compresión de texturas ~97% para carga instantánea en celular) y se conectan al motor.

---

## 1. Los 8 Sets de Armaduras y Armas (7 piezas por set)
*Formato ideal (igual que Set 1):* generar solo el lado **derecho** para Guantelete, Pierna y Bota (el motor los espeja automáticamente al lado izquierdo) + una lámina `Set General.png` en fondo blanco para recortar los 7 íconos.

- [x] **Set 1 — Guardia de la Llanura** (`common`, Tier 1 · Colinas de Bruma Roja) — *Integrado*
- [ ] **Set 2 — Forja de la Cantera** (`common`, Tier 1 · Minas Hundidas de Grava Gris)
- [ ] **Set 3 — Marea de Coral Negro** (`uncommon`, Tier 2 · Arrecifes del Mar de Salina Eterna)
- [ ] **Set 4 — Centinela del Bosque Férreo** (`uncommon`, Tier 2 · Espesura de los Robles de Hierro)
- [ ] **Set 5 — Volcano** (`rare`, Tier 3 · Fosa del Mar de Piroclasto)
- [ ] **Set 6 — Velo de Escarcha Eterna** (`rare`, Tier 3 · Glaciares del Mar Helado de Kryos)
- [ ] **Set 7 — Soberano de las Arenas Solares** (`epic`, Tier 4 · Ciudad Enterrada de Heliópolis)
- [ ] **Set 8 — Égida del Abismo Astral** (`legendary`, Tier 5 · Vórtice del Mar de Éter)

---

## 2. Enemigos Principales (Riggeados con animaciones) — *Máximo impacto visual*
Pedir en Meshy Auto-Rig + 4 animaciones básicas (`Idle`, `Walk`, `Attack`, `Death`):
- [ ] `wild_boar.glb` — Jabalí de Erimanto (Tier 1)
- [ ] `satyr_raider.glb` — Sátiro Saqueador (Tier 2)
- [ ] `skeleton_hoplite.glb` — Hoplita Esqueleto (Tier 3)
- [ ] `obsidian_golem.glb` — Coloso de Obsidiana (Jefe Élite)

---

## 3. Herramientas de Recolección (Estáticas, sin rig)
Se montan directo en el socket `mixamorig:RightHand` igual que las armas:
- [ ] `axe.glb` — Hacha de Leñador
- [ ] `pickaxe.glb` — Pico de Minero
- [ ] `shovel.glb` — Pala / Azada Agrícola
- [ ] `hammer.glb` — Martillo de Obra

---

## 4. Estaciones del Refugio y Edificios de Ciudad (Estáticos)
### Prioridad Alta (Refugio)
- [ ] `workbench.glb` — Mesa de Crafteo
- [ ] `stone_furnace.glb` — Horno de Fundición
- [ ] `storage_chest.glb` — Baúl de Almacenamiento (estilo MU)
- [ ] `refuge_house.glb` — Cabaña / Refugio Personal
- [ ] `artisan_forge.glb` — Forja del Herrero

### Prioridad Media (Ciudad y Puerto)
- [ ] `market_stall.glb` — Puesto de Mercado del Ágora
- [ ] `healing_shrine.glb` — Templo / Santuario de Asclepio
- [ ] `birreme.glb` — Barco griego para el muelle

---

## 5. NPCs Clave del Ágora (Riggeados solo con animación `Idle`)
- [ ] Herrero Damón
- [ ] Mercader Nikias
- [ ] Alquimista Circe
- [ ] Barquero del Refugio

---

## 6. Naturaleza y Escenario (2–3 variantes estáticas reutilizables)
- [ ] Olivo mediterráneo
- [ ] Pino / Ciprés costero
- [ ] Roca con vetas/cristales minerales
