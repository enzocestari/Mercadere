# Modelos 3D de Meshy.ai (`assets/models/`)

Colocá acá tus archivos `.glb` exportados desde **Meshy.ai** y activalos cambiando `enabled: true` en `src/render/modelLoader.js` (`MODEL_MANIFEST`).

El motor escala y apoya automáticamente cada modelo en el suelo (`y = 0`), y si falta algún archivo hace fallback al modelo 3D procedural sin romper el juego.

## Recomendaciones para que vuele en celular
- **Formato:** `.glb` (glTF binario con texturas embebidas).
- **Polígonos:** usá **Low Poly / 5k–15k triángulos** (en Meshy: *Target Polycount: 8,000–12,000* para personajes, *3,000–6,000* para edificios/objetos).
- **Texturas:** 1024×1024 (1K) suele verse genial desde cámara isométrica y pesa ~1–3 MB por modelo.
- **Animaciones (personajes y enemigos):** en Meshy activá *Auto-Rig* y exportá con clips llamados `Idle`, `Walk`/`Run`, `Attack` y opcionalmente `Death`.
- **Orientación:** si un modelo mira hacia atrás o de costado, ajustá `rotY: Math.PI` (o `Math.PI / 2`) en `MODEL_MANIFEST`.

## Nombres de archivo listos en `MODEL_MANIFEST`
- **Héroe:** `hero_hoplite.glb`
- **Enemigos:** `wild_boar.glb`, `satyr_raider.glb`, `skeleton_hoplite.glb`, `obsidian_golem.glb`
- **Construcciones:** `market_stall.glb`, `artisan_forge.glb`, `stone_warehouse.glb`, `watchtower.glb`, `healing_shrine.glb`, `lumber_camp.glb`, `bronze_brazier.glb`
- **Estaciones futuras:** `workbench.glb`, `stone_furnace.glb`, `storage_chest.glb`
