"""Push avulso (v10.4): o repo PRIVADO habitos-videos dispara o workflow avisar.yml daqui quando a IA responde
no chat ou termina a avaliação por vídeo. Os Secrets do push (PUSH_SUBSCRIPTION/VAPID_PRIVATE_KEY) só existem
neste repo, então o aviso sai daqui.

O REPO É PÚBLICO e os inputs do workflow aparecem no run: o texto do aviso nunca leva conteúdo da conversa,
só o tipo do treino e a data ("Resposta sobre a musculação de 29/12"). O `url` só pode ser um caminho do app.
"""
import json
import os
import re
import sys


def limpar(titulo, texto, url):
    """Puro: valida e corta o que vai no push."""
    titulo = (titulo or "Rotina").strip()[:60]
    texto = (texto or "Toque para abrir.").strip()[:140]
    url = url if re.fullmatch(r"\./\?(chat=[0-9]{3,20}|avaliacao=[A-Za-z0-9_-]{6,64}|aba=[a-z]{3,12})", url or "") else "./?aba=hoje"
    return titulo, texto, url


def main():
    titulo, texto, url = limpar(os.environ.get("AVISO_TITULO"), os.environ.get("AVISO_TEXTO"), os.environ.get("AVISO_URL"))
    sub, vapid = os.environ.get("PUSH_SUBSCRIPTION"), os.environ.get("VAPID_PRIVATE_KEY")
    if not sub or not vapid:
        print("[aviso] sem PUSH_SUBSCRIPTION/VAPID_PRIVATE_KEY — nada a enviar")
        return
    from pywebpush import webpush
    try:
        webpush(subscription_info=json.loads(sub), data=json.dumps({"titulo": titulo, "corpo": texto, "url": url}),
                vapid_private_key=vapid, vapid_claims={"sub": "mailto:guirangel17@users.noreply.github.com"})
        print(f"[ok] push enviado: {titulo} · {url}")
    except Exception as e:  # noqa: BLE001
        # 410 Gone = inscrição morta: religar o toggle em Ajustes e recolar o Secret PUSH_SUBSCRIPTION
        print(f"[aviso] push não enviado: {str(e)[:200]}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
