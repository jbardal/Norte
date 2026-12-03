"""Local-only import preview for normalized activity summaries.

No network, credentials, GPS, or raw FIT parsing. Dates are local calendar dates.
Stable IDs must come from the exporting source, not distance or time.
"""
import csv
import io
import re
from local_engine import day, number

def preview_running_csv(raw, existing_logs):
    if not isinstance(raw, str) or len(raw) > 2_000_000:
        raise ValueError("Archivo demasiado grande o inválido")
    reader = csv.DictReader(io.StringIO(raw.lstrip("\ufeff")), strict=True)
    if reader.fieldnames != ["source", "activity_id", "date", "distance_km"]:
        raise ValueError("Cabecera inválida")
    known = {row["id"]: row for row in existing_logs}
    pending = []
    duplicates = 0
    for i, row in enumerate(reader):
        if i >= 10000 or None in row or any(v is None for v in row.values()):
            raise ValueError("Fila inválida o límite superado")
        source, activity_id = row["source"], row["activity_id"]
        if source not in ("coros", "strava", "manual") or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", activity_id):
            raise ValueError("Identificador inválido")
        date = day(row["date"]).isoformat()
        distance = number(float(row["distance_km"]), 1000)
        key = f"activity:{source}:{activity_id}"
        entry = dict(id=key, date=date, type="km", value=distance)
        if key in known:
            if any(known[key].get(k) != v for k, v in entry.items()):
                raise ValueError("Conflicto de actividad")
            duplicates += 1
            continue
        known[key] = entry
        pending.append(entry)
    return dict(pending=pending, duplicates=duplicates)
