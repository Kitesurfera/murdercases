#!/usr/bin/env bash
# Fase 53: hace los modelos de la autopsia (src/ar/autopsy/cuerpo.bin e interior.bin).
#   uso: tools/autopsy/build.sh CARPETA_DE_TRABAJO     (con BLENDER=ruta y PYTHON=un python con numpy)
# Antes, en CARPETA_DE_TRABAJO:
#   dl/x/partof_BP3D_4.0_obj_99/*.obj, dl/partof_element_parts.txt
#       BodyParts3D 4.0 (https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, CC BY 4.0
#   human_base_meshes_bundle.blend
#       Human Base Meshes de Blender Studio (CC0): de ahí salen las orejas
# El modelo se queda sin detalle en la cadera (un volumen liso) y siempre lleva la sábana; las mujeres, también el pecho.
set -euo pipefail
W=$(realpath "$1"); T=$(cd "$(dirname "$0")" && pwd); B=${BLENDER:-blender}; P=${PYTHON:-python3}
mkdir -p "$W/st" "$W/out"
b() { "$B" -b "$1" -t 1 -P "$T/$2" -- "$W" "${@:3}"; }
"$B" -b --factory-startup -P "$T/body.py" -- "$W"   # la piel, tumbada
b "$W/skin0.blend" body3.py                         # párpados cerrados y cadera lisa
b "$W/skin1.blend" s1.py                            # orejas, pelo, barbas, manos, huesos de brazos y piernas, juntas
b "$W/st/s1.blend" s1b.py                           # esqueleto y órganos, pieza a pieza
for w in sheetM sheetF bandF proneM proneF; do b "$W/st/s1.blend" s2.py "$w"; done   # los paños caen de verdad
b "$W/st/s1.blend" s3.py body; b "$W/st/s1.blend" s3.py in                             # sombras de contacto
b "$W/st/s1.blend" dump.py
"$P" "$T/pack.py" "$W" "$W/out"                     # cose, ordena y comprime
cp "$W/out/cuerpo.bin" "$W/out/interior.bin" "$T/../../src/ar/autopsy/"
# Si cambia la postura (pose.py ↔ src/ar/autopsyPose.ts): cp "$W/out/check.json" "$T/../../tests/data/autopsy-pose.json"
