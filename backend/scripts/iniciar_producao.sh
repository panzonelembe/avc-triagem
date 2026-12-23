#!/usr/bin/env bash
# Arranque em produção (Render): aplica as migrações pendentes e sobe o gunicorn.
#
# As migrações correm aqui e não num "pre-deploy" porque esse passo não existe
# no plano gratuito do Render. O yoyo só aplica o que falta e usa um bloqueio
# na base de dados, por isso repetir o arranque é seguro.
set -euo pipefail

cd "$(dirname "$0")/.."

: "${DATABASE_URL:?DATABASE_URL não definida}"

# O yoyo só reconhece o esquema postgresql:// (alguns serviços dão postgres://).
URL_MIGRACOES="${DATABASE_URL/#postgres:\/\//postgresql://}"

echo "A aplicar migrações pendentes..."
yoyo apply --batch --no-config-file --database "$URL_MIGRACOES" ./database/migrations

exec gunicorn -c gunicorn.conf.py app:app
