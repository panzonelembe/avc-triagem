"""
Configuração do gunicorn para produção (Render).

- Um único processo: o limitador do assistente vive em memória (api/limite.py)
  e o plano gratuito do Render tem 512 MB, onde o XGBoost + SHAP já ocupam
  boa parte. Várias threads cobrem pedidos em paralelo, como as chamadas ao
  Gemini, que esperam pela rede até ~20 s.
- O Render indica a porta em $PORT.
"""

import os

bind = f"0.0.0.0:{os.environ.get('PORT', '5000')}"
workers = int(os.environ.get("WEB_CONCURRENCY", "1"))
worker_class = "gthread"
threads = int(os.environ.get("GUNICORN_THREADS", "4"))
# O assistente responde em até ~20 s; a margem evita matar um pedido válido.
timeout = 60
graceful_timeout = 30
keepalive = 5
# O proxy do Render define X-Forwarded-For/Proto.
forwarded_allow_ips = "*"
accesslog = "-"
errorlog = "-"
loglevel = os.environ.get("LOG_LEVEL", "info")
