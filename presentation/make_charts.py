"""Slide-ready charts (PNG, 16:9) from presentation/data/. Run from the repo root:

    backend/.venv/bin/python presentation/make_charts.py
"""
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

HERE = Path(__file__).resolve().parent
DATA, OUT = HERE / "data", HERE / "charts"
OUT.mkdir(exist_ok=True)

# reference palette (validated: scripts/validate_palette.js, light mode) + text inks
BLUE, ORANGE, AQUA = "#257de0", "#f47230", "#00b894"
INK, INK2, GRID, BASE = "#191919", "#666666", "#e8e8e8", "#9c9c9c"
ORANGE_INK = INK  # values stay in text ink
TARGET, LOW = "#e7f5ec", "#c0392b"

plt.rcParams.update({
    "font.family": ["Helvetica Neue", "Arial"], "font.size": 13, "text.color": INK,
    "axes.edgecolor": GRID, "axes.labelcolor": INK2, "xtick.color": INK2, "ytick.color": INK2,
    "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False,
    "axes.grid": True, "axes.grid.axis": "y", "grid.color": GRID, "grid.linewidth": 0.8,
    "axes.titlesize": 18, "axes.titleweight": "bold", "axes.titlelocation": "left", "axes.titlepad": 26,
    "legend.frameon": False, "figure.dpi": 100, "savefig.dpi": 200, "savefig.bbox": "tight",
})


def fr(v: float, digits: int = 1) -> str:
    """French decimal comma."""
    return f"{v:.{digits}f}".replace(".", ",")


def subtitle(ax, text):
    ax.text(0, 1.02, text, transform=ax.transAxes, color=INK2, fontsize=12, va="bottom")


def save(fig, name):
    fig.savefig(OUT / name, facecolor="white")
    plt.close(fig)
    print("wrote", OUT / name)


def chart_alert_example():
    ex = json.loads((DATA / "example_forecasts.json").read_text())[0]
    act = pd.DataFrame(ex["actual"]).assign(t=lambda d: pd.to_datetime(d.t))
    fc = pd.DataFrame(ex["forecast"]).assign(t=lambda d: pd.to_datetime(d.t))
    t0 = pd.Timestamp(ex["t0"])
    rel = lambda ts: (ts - t0).dt.total_seconds() / 60
    fig, ax = plt.subplots(figsize=(12, 6))
    ax.axhspan(70, 180, color=TARGET, zorder=0)
    ax.axhline(70, color=LOW, lw=1.2, zorder=1)
    ax.text(-178, 72, "70 mg/dL : seuil d'hypo", color=LOW, fontsize=11, va="bottom")
    ax.fill_between(rel(fc.t), fc.lo, fc.hi, color=ORANGE, alpha=0.18, lw=0, zorder=2)
    ax.plot(rel(fc.t), fc["median"], color=ORANGE, lw=2.2, ls=(0, (5, 3)), zorder=3)
    past, future = act[act.t <= t0], act[act.t >= t0]
    ax.plot(rel(past.t), past.g, color=BLUE, lw=2.2, zorder=4)
    ax.plot(rel(future.t), future.g, color=BLUE, lw=2.2, alpha=0.35, zorder=4)
    ax.scatter([0], [past.g.iloc[-1]], s=70, color=BLUE, edgecolor="white", lw=2, zorder=5)
    ax.axvline(0, color=INK2, lw=1, ls=":", zorder=1)
    ax.annotate(f"Alerte de Mo\nrisque d'hypo dans l'heure : {ex['prob_hypo60'] * 100:.0f} %", xy=(0, past.g.iloc[-1]),
                xytext=(-172, 128), fontsize=12, color=INK, arrowprops=dict(arrowstyle="-", color=INK2, lw=1))
    ax.text(98, future.g.max() + 10, "Ce qui s'est\npassé ensuite", color=INK2, fontsize=11, ha="center")
    first_low = future[future.g < 70].t.iloc[0]
    ax.annotate(f"Hypo réelle, {ex['minutes_before_hypo']:.0f} min plus tard", xy=(rel(pd.Series([first_low])).iloc[0], 69),
                xytext=(48, 30), fontsize=12, color=LOW, arrowprops=dict(arrowstyle="-", color=LOW, lw=1))
    ax.text(122, fc["median"].iloc[-1], "Prévision\n(bande 80 %)", color=INK, fontsize=11, va="center")
    ax.text(-178, past.g.max() + 8, "Glycémie mesurée", color=INK, fontsize=11)
    ax.set_xlim(-180, 150)
    ax.set_ylim(20, max(260, act.g.max() + 30))
    ax.set_xticks(range(-180, 121, 30))
    ax.set_xticklabels([f"{m:+d} min" if m else "maintenant" for m in range(-180, 121, 30)])
    ax.set_ylabel("mg/dL")
    ax.set_title("Mo voit l'hypo venir une heure avant")
    subtitle(ax, "Exemple réel : une personne avec un diabète de type 1, sur une période que le modèle n'a pas vue à "
                 "l'entraînement")
    save(fig, "1_alerte_hypo_exemple.png")


def chart_error_by_horizon():
    f = pd.read_csv(DATA / "forecast_metrics.csv")
    t1 = f[f.group == "T1D"]
    known = t1[(t1.scenario == "known_user") & (t1.model == "model")].sort_values("horizon_min")
    pers = t1[(t1.scenario == "known_user") & (t1.model == "persistence")].sort_values("horizon_min")
    new = t1[t1.scenario == "new_user_day1"].sort_values("horizon_min")
    fig, ax = plt.subplots(figsize=(12, 6))
    for d, color, label, ls in ((pers, BASE, "Sans modèle (la glycémie ne bouge pas)", "-"),
                                (known, BLUE, "Notre modèle, avec l'historique de la personne", "-")):
        ax.plot(d.horizon_min, d.rmse_median_person, color=color, lw=2.2, ls=ls, marker="o", ms=8,
                markeredgecolor="white", markeredgewidth=2, label=label)
        ax.text(d.horizon_min.iloc[-1] + 3, d.rmse_median_person.iloc[-1], fr(d.rmse_median_person.iloc[-1]),
                color=INK, va="center", fontsize=12)
    ax.plot(new.horizon_min, new.rmse_median_person, ls="none", marker="D", ms=9, color=ORANGE,
            markeredgecolor="white", markeredgewidth=2, label="Notre modèle, nouvel utilisateur (1er jour)")
    for _, r in new.iterrows():
        ax.text(r.horizon_min + 2, r.rmse_median_person + 1.6, fr(r.rmse_median_person), ha="left", va="center",
                color=ORANGE_INK, fontsize=11)
    for _, r in known[known.horizon_min.isin([30, 60])].iterrows():
        ax.text(r.horizon_min + 2, r.rmse_median_person - 3.3, fr(r.rmse_median_person), ha="left", color=INK, fontsize=11)
    for _, r in pers[pers.horizon_min.isin([30, 60])].iterrows():
        ax.text(r.horizon_min, r.rmse_median_person + 1.8, fr(r.rmse_median_person), ha="center", color=INK2, fontsize=11)
    cut = (1 - known.rmse_median_person.values / pers.rmse_median_person.values) * 100
    ax.set_xticks([15, 30, 45, 60, 90, 120])
    ax.set_xticklabels([f"{h} min" for h in (15, 30, 45, 60, 90, 120)])
    ax.set_xlim(8, 130)
    ax.set_ylim(0, 58)
    ax.set_ylabel("Erreur typique (RMSE, mg/dL)")
    ax.set_xlabel("Horizon de prévision")
    ax.legend(loc="upper left", fontsize=12)
    ax.set_title(f"Une erreur {cut.min():.0f} à {cut.max():.0f} % plus faible que sans modèle")
    subtitle(ax, "66 personnes avec un diabète de type 1, testées sur les 30 % les plus récents de leurs données")
    save(fig, "2_erreur_par_horizon.png")


def chart_signals():
    s = pd.read_csv(DATA / "signals.csv")
    fig, axes = plt.subplots(1, 2, figsize=(13, 5.6), gridspec_kw={"wspace": 0.35})
    x = range(len(s))
    for ax, (a, b, la, lb, title, sub) in zip(axes, (
        ("evening_peak_if_17h_above_180_pct", "evening_peak_if_17h_below_140_pct", "Glycémie > 180 à 17 h",
         "Glycémie < 140 à 17 h", "Le signal de 17 h", "Part des soirées avec un pic > 250 mg/dL (18-22 h)"),
        ("hypo_60min_if_falling_3_pct", "hypo_60min_baseline_pct", "Baisse ≥ 3 mg/dL/min (entre 100 et 180)",
         "En temps normal", "La descente rapide", "Risque de passer sous 70 mg/dL dans l'heure"))):
        w = 0.36
        b1 = ax.bar([i - w / 2 - 0.01 for i in x], s[a], w, color=ORANGE, label=la)
        b2 = ax.bar([i + w / 2 + 0.01 for i in x], s[b], w, color=BLUE, label=lb)
        for bars in (b1, b2):
            for r in bars:
                ax.text(r.get_x() + r.get_width() / 2, r.get_height() + 1.2, f"{r.get_height():.0f} %", ha="center",
                        color=INK, fontsize=11)
        ax.set_xticks(list(x))
        ax.set_xticklabels([g.replace("Diabète de ", "Diabète de\n") for g in s.group_label])
        ax.set_ylim(0, 100 if "evening" in a else 40)
        ax.set_yticks([])
        ax.spines["bottom"].set_color(GRID)
        ax.grid(False)
        ax.legend(loc="upper right", fontsize=11)
        ax.set_title(title)
        subtitle(ax, sub)
    save(fig, "3_signaux_precoces.png")


def chart_what_helps():
    a = pd.read_csv(DATA / "ablation.csv")
    a = a[a.horizon_min == 60]
    levers = ["Historique 3 h + profil de la personne", "Repas notés (photo)", "Tout ensemble"]
    fig, ax = plt.subplots(figsize=(12, 5.2))
    h = 0.36
    for j, (grp, color) in enumerate((("Diabète de type 1 (avec insuline)", BLUE), ("Sans insuline (DT2, prédiabète)", ORANGE))):
        d = a[a.group_label == grp].set_index("lever").reindex(levers)
        ys = [i + (j - 0.5) * (h + 0.02) for i in range(len(levers))]
        ax.barh(ys, d.reduction_pct, h, color=color, label=grp)
        for y, v in zip(ys, d.reduction_pct):
            ax.text(v + 0.3, y, f"−{v:.0f} %", va="center", color=INK, fontsize=12)
    ax.set_yticks(range(len(levers)))
    ax.set_yticklabels(levers)
    ax.invert_yaxis()
    ax.set_xlim(0, 26)
    ax.set_xticks([])
    ax.grid(False)
    ax.legend(loc="center right", fontsize=12)
    ax.set_title("La photo du repas compte surtout sans insuline")
    subtitle(ax, "Baisse de l'erreur de prévision à 60 min par rapport au modèle de base")
    save(fig, "4_ce_qui_reduit_l_erreur.png")


def chart_friend_profile():
    p = pd.read_csv(DATA / "friend_hourly_profile.csv")
    x = p.hour + 0.5
    fig, ax = plt.subplots(figsize=(12, 5.6))
    ax.axhspan(70, 180, color=TARGET, zorder=0)
    ax.axhline(70, color=LOW, lw=1.2)
    ax.axhline(250, color=ORANGE, lw=1, ls=(0, (4, 3)))
    ax.fill_between(x, p.p25, p.p75, color=BLUE, alpha=0.2, lw=0)
    ax.plot(x, p["median"], color=BLUE, lw=2.4)
    ax.axvline(17, color=INK2, lw=1, ls=":")
    ax.text(16.8, 52, "17 h : le signal", ha="right", color=INK2, fontsize=11)
    ax.annotate("20 h : médiane 218 mg/dL, un tiers du temps au-dessus de 250", xy=(20.5, p["median"][20]),
                xytext=(23.9, 300), ha="right", color=INK, fontsize=11,
                arrowprops=dict(arrowstyle="-", color=INK2, lw=1, shrinkB=4))
    ax.text(0.3, 251, "250", color=ORANGE, fontsize=10, va="bottom")
    ax.text(0.3, 182, "cible 70-180", color="#2e8b57", fontsize=10, va="bottom")
    ax.set_xlim(0, 24)
    ax.set_ylim(40, 320)
    ax.set_xticks(range(0, 25, 3))
    ax.set_xticklabels([f"{h} h" for h in range(0, 25, 3)])
    ax.set_ylabel("mg/dL")
    ax.set_title("Chez notre ami, la soirée est le moment à risque")
    subtitle(ax, "90 jours de Dexcom, heure par heure : médiane et 50 % central des valeurs")
    save(fig, "5_profil_ami.png")


if __name__ == "__main__":
    chart_alert_example()
    chart_error_by_horizon()
    chart_signals()
    chart_what_helps()
    chart_friend_profile()
