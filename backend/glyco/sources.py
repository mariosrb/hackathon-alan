"""Where readings come from: LibreLinkUp (live) and replay (demo from recorded data)."""
from __future__ import annotations

import time
import warnings
from datetime import timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
from requests import HTTPError

from . import features as F
from .i18n import tr


class LibreLinkUpSource:
    """Reads the sensor of the person who shares with a LibreLinkUp follower account.

    Data path: sensor -> Libre app on the wearer's phone (Bluetooth) -> Abbott cloud -> this follower API.
    One call returns ~12 h of history (graph) plus the latest reading (updated about every minute).
    """

    TREND = {1: "↓", 2: "↘", 3: "→", 4: "↗", 5: "↑"}  # LibreLinkUp TrendArrow codes

    def __init__(self, email: str, password: str, region: str = "EU", patient_index: int = 0,
                 tz: str = "Europe/Paris", client_factory=None, app_version: str | None = None):
        import pylibrelinkup.pylibrelinkup as llu_module
        from pylibrelinkup import APIUrl, PyLibreLinkUp

        if app_version:  # Abbott rejects old client versions (status 920)
            llu_module.HEADERS["version"] = app_version
        self._factory = client_factory or PyLibreLinkUp
        self._url = APIUrl.from_string(region)
        self.email, self.password, self.patient_index = email, password, patient_index
        self.tz = ZoneInfo(tz)
        self._client = None
        self._patient = None
        self.last_current: dict | None = None  # the sensor's own latest reading and trend arrow

    def _connect(self) -> None:
        from pylibrelinkup.exceptions import RedirectError

        client = self._factory(email=self.email, password=self.password, api_url=self._url)
        try:
            client.authenticate()
        except RedirectError as e:  # account lives in another region
            self._url = e.region
            client = self._factory(email=self.email, password=self.password, api_url=self._url)
            client.authenticate()
        patients = client.get_patients()
        if not patients:
            raise RuntimeError(tr("Aucune personne ne partage ses données avec ce compte LibreLinkUp.",
                                  "No one is sharing their data with this LibreLinkUp account yet."))
        self._client, self._patient = client, patients[min(self.patient_index, len(patients) - 1)]

    def _local(self, m) -> pd.Timestamp:
        ts = m.factory_timestamp  # UTC, tz-aware
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        return pd.Timestamp(ts.astimezone(self.tz).replace(tzinfo=None))

    def fetch(self) -> list[tuple[pd.Timestamp, float]]:
        """Returns [(local time, mg/dL)] for the last ~12 h, newest included."""
        for attempt in range(2):
            try:
                if self._client is None:
                    self._connect()
                with warnings.catch_warnings():
                    warnings.simplefilter("ignore", DeprecationWarning)
                    graph = self._client.read(self._patient)  # one call: history + current
                points = list(graph.history) + [graph.current]
                cur = graph.current
                trend = int(getattr(cur, "trend", 0) or 0)
                self.last_current = {"time": self._local(cur).isoformat(), "glucose_mgdl": cur.value_in_mg_per_dl,
                                     "trend_code": trend, "trend_arrow": self.TREND.get(trend, "?"),
                                     "is_low": bool(getattr(cur, "is_low", False)),
                                     "is_high": bool(getattr(cur, "is_high", False))}
                return sorted({self._local(m): float(m.value_in_mg_per_dl) for m in points if m.value_in_mg_per_dl}.items())
            except HTTPError as e:  # expired token: reconnect once
                if attempt == 0 and e.response is not None and e.response.status_code in (401, 403):
                    self._client = None
                    continue
                raise
        return []

    @property
    def patient_name(self) -> str | None:
        return f"{self._patient.first_name} {self._patient.last_name}" if self._patient else None


def load_recording(source: str, settings) -> tuple[pd.Series, pd.DataFrame | None, str]:
    """A recorded series for the demo: 'friend' (private PDF export) or a CSV in demo_data/."""
    if source == "friend":
        path = Path(settings.friend_csv)
        if not path.exists():
            raise FileNotFoundError(tr(f"{path} introuvable (données privées de l'ami, non versionnées)",
                                       f"{path} not found (the friend's private data, not in the repo)"))
        d = pd.read_csv(path, parse_dates=["timestamp"])
        return d.set_index("timestamp")["glucose_mgdl"], None, "unknown"
    path = Path(settings.demo_dir) / f"{source}.csv"
    if not path.exists():
        raise FileNotFoundError(tr(f"{path} introuvable", f"{path} not found"))
    d = pd.read_csv(path, parse_dates=["timestamp"]).set_index("timestamp")
    meals = None
    if "carbs" in d:
        m = d[(d.carbs.fillna(0) > 0) | (d.get("insulin", pd.Series(0, d.index)).fillna(0) > 0)]
        meals = pd.DataFrame({"ts": m.index, "carbs": m.carbs.values,
                              "insulin": m["insulin"].values if "insulin" in m else None})
    dtype = str(d["diabetes_type"].iloc[0]) if "diabetes_type" in d else "unknown"
    return d["glucose"].dropna(), meals, dtype


def _best_onset(s: pd.Series, s_ok: pd.Series, flag: pd.Series, prefer_high_before: bool) -> pd.Timestamp | None:
    """The episode (>= 15 min) preceded by the clearest move towards it, i.e. the most visible demo."""
    best, best_score = None, -float("inf")
    for o in s_ok.index[flag & ~flag.shift(1, fill_value=True)]:
        if flag[o: o + pd.Timedelta("10min")].sum() < 3:
            continue
        before = s[o - pd.Timedelta("75min"): o - pd.Timedelta("30min")]
        if len(before) < 8 or (flag[o - pd.Timedelta("90min"): o - pd.Timedelta("5min")]).any():
            continue
        score = before.mean() if prefer_high_before else -before.mean()
        if score > best_score:
            best, best_score = o, score
    return best


def pick_start(series: pd.Series, scenario: str, warmup_hours: int = 24) -> tuple[pd.Timestamp, bool]:
    """A start moment that makes a good demo, and whether the scenario was found in the recording:
    'hypo' 45 min before a low, 'high' 50 min before a rise above 250, 'evening' at 16:30 on a day
    already above 180 at 17 h, 'middle' the middle of the recording."""
    s = F.regularize(series).dropna()
    s_ok = s[s.index >= s.index.min() + pd.Timedelta(hours=warmup_hours)]
    if scenario == "hypo":
        o = _best_onset(s, s_ok, s_ok < 70, prefer_high_before=True)
        if o is not None:
            return o - pd.Timedelta("45min"), True
    if scenario == "high":
        o = _best_onset(s, s_ok, s_ok > 250, prefer_high_before=False)
        if o is not None:
            return o - pd.Timedelta("50min"), True
    if scenario == "evening":  # already high at 17 h, not yet above 250, and the evening peak does come
        for day in sorted(set(s_ok.index.normalize())):
            t = day + pd.Timedelta(hours=16, minutes=40)
            at_17 = s[day + pd.Timedelta(hours=17): day + pd.Timedelta(hours=17, minutes=55)]
            evening = s[day + pd.Timedelta(hours=19): day + pd.Timedelta(hours=22)]
            if t in s.index and 140 <= s[t] <= 230 and len(at_17) > 6 and 180 < at_17.mean() < 250 \
                    and at_17.max() < 250 and len(evening) > 20 and evening.max() > 250:
                return t, True
    middle = s_ok.index[len(s_ok) // 2] if len(s_ok) else s.index.max()
    return middle, scenario == "middle"


class Replay:
    """Plays a recording as if it were live, `speed` times faster than real time.

    The recording is moved by whole days to today, so the time of day is kept (16:40 stays 16:40:
    the models and the personal patterns depend on it). The virtual clock starts at `start` and runs
    `speed` times faster than real time. The `warmup_hours` before `start` are available at once.
    """

    def __init__(self, series: pd.Series, meals: pd.DataFrame | None, start: pd.Timestamp, speed: float = 60.0,
                 warmup_hours: int = 24, wall_now: pd.Timestamp | None = None):
        self.speed = float(speed)
        today = (wall_now or pd.Timestamp.now()).normalize()
        self.shift = today - pd.Timestamp(start).normalize()
        self.wall_start = pd.Timestamp(start) + self.shift  # virtual time when the replay begins
        self.series = series.sort_index()
        self.meals = meals
        self.warmup = pd.Timedelta(hours=warmup_hours)
        self.start = pd.Timestamp(start)
        self.released_until = self.start - self.warmup - pd.Timedelta("1s")
        self.real_t0 = time.monotonic()

    def virtual_now(self) -> pd.Timestamp:
        return self.wall_start + pd.Timedelta(seconds=(time.monotonic() - self.real_t0) * self.speed)

    def recording_now(self) -> pd.Timestamp:
        return self.virtual_now() - self.shift

    def due(self) -> tuple[list[tuple[pd.Timestamp, float]], pd.DataFrame | None]:
        """New readings (and meals) whose time has come, already shifted to the virtual clock."""
        until = self.recording_now()
        new = self.series[(self.series.index > self.released_until) & (self.series.index <= until)]
        meals = None
        if self.meals is not None:
            m = self.meals[(self.meals.ts > self.released_until) & (self.meals.ts <= until)].copy()
            m["ts"] = m.ts + self.shift
            meals = m
        self.released_until = until
        return [(t + self.shift, float(g)) for t, g in new.items()], meals

    @property
    def finished(self) -> bool:
        return self.released_until >= self.series.index.max()
