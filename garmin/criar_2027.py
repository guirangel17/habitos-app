"""Cria e agenda no Garmin o plano de 2027 (academia 4x + corrida até jul).

    python criar_2027.py            # cria o que falta e agenda tudo (idempotente pelo registro)
    python criar_2027.py --dry-run  # só lista
    python criar_2027.py --atualizar [nome...]  # PUT preservando workoutId (ex.: após o teste de 10/03)
"""
import sys
import garmin_api as api
from criar import criar_forca_resiliente
from treinos_forca import CATALOGO_FORCA, AGENDA_FORCA_2027
from treinos_corrida_2027 import CATALOGO_2027, AGENDA_2027


def main():
    argv = sys.argv[1:]
    if "--dry-run" in argv:
        for d, n in sorted(AGENDA_FORCA_2027 + AGENDA_2027):
            print(d, n)
        print(len(AGENDA_FORCA_2027), "força +", len(AGENDA_2027), "corrida")
        return
    print("conta:", api.conectar())
    if argv and argv[0] == "--atualizar":
        nomes = argv[1:] or [n for n in CATALOGO_2027 if not n.startswith("27 Longão") and "Fácil" not in n and "Social" not in n]
        for n in nomes:
            cat = CATALOGO_2027 if n in CATALOGO_2027 else CATALOGO_FORCA
            print(n, api.atualizar_workout(n, cat[n]))
        return
    ids = {}
    for d, n in AGENDA_FORCA_2027:
        if n not in ids:
            ids[n] = criar_forca_resiliente(CATALOGO_FORCA[n])
        api.agendar(ids[n], d, n)
    print("força ok:", len(AGENDA_FORCA_2027))
    for d, n in AGENDA_2027:
        if n not in ids:
            ids[n] = api.criar_workout(CATALOGO_2027[n])
        api.agendar(ids[n], d, n)
    print("corrida ok:", len(AGENDA_2027), "| treinos únicos:", len(ids))


if __name__ == "__main__":
    main()
