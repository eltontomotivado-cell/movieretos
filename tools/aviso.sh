#!/usr/bin/env bash
# Aviso de «la prueba ha fallado en main». Lo llama la Action de pruebas (.github/workflows/pruebas.yml):
#   bash tools/aviso.sh rojo    abre un aviso (issue con la etiqueta «prueba-en-rojo») o añade un comentario al que ya hay
#   bash tools/aviso.sh verde   cierra los avisos abiertos, porque main vuelve a pasar
# Usa la herramienta «gh», que ya viene en las máquinas de GitHub, con el permiso de la propia Action.
set -euo pipefail

ETIQUETA="prueba-en-rojo"
CAMBIO="${GITHUB_SHA:0:7}"

abiertos() {
  gh issue list --label "$ETIQUETA" --state open --limit 20 --json number --jq '.[].number'
}

case "${1:-}" in
  rojo)
    gh label create "$ETIQUETA" --color B60205 --description "La prueba completa ha fallado en main" --force
    titulo="$(printf '%s' "${MENSAJE:-}" | head -n 1 | cut -c 1-120)"
    texto="$(cat <<TXT
@${DUENO} La prueba completa ha fallado en \`main\`.

- **Cambio:** ${CAMBIO}${titulo:+ («${titulo}»)}
- **Qué ha fallado:** ${EJECUCION}

**Ojo:** Cloudflare publica \`main\` sin esperar a la prueba, así que este cambio puede estar ya en movieretos.com.

**Qué hacer:** abre una sesión de Claude y dile «arregla la prueba en rojo de main». Este aviso se cierra solo cuando \`main\` vuelve a pasar la prueba.
TXT
)"
    n="$(abiertos)"
    n="${n%%$'\n'*}"
    if [ -n "$n" ]; then
      gh issue comment "$n" --body "$texto"
    else
      gh issue create --title "La prueba completa falla en main" --label "$ETIQUETA" --body "$texto"
    fi
    ;;
  verde)
    for n in $(abiertos); do
      gh issue close "$n" --comment "Arreglado: \`main\` vuelve a pasar la prueba completa (${CAMBIO})."
    done
    ;;
  *)
    echo "Uso: bash tools/aviso.sh rojo|verde" >&2
    exit 2
    ;;
esac
