"""Capacity staffing settings. The saved table intentionally starts empty."""
from .store import store
from .workflow import check, permitted

STATIONS = ("SMF", "PC", "BB", "ASM", "WIR", "TST", "DSP")


def get_capacity(user):
    with store.transaction() as q:
        saved = {row["stationKey"]: row["crew"]
                 for row in q("SELECT stationKey,crew FROM CapacitySettings")}
    return {"shiftHours": 8, "efficiency": 85,
            "stations": [{"stationKey": key, "crew": saved.get(key, 0)} for key in STATIONS]}


def save_capacity(user, payload):
    check(permitted(user, "Admin"), "Admin access required", 403)
    check(isinstance(payload, dict) and isinstance(payload.get("stations"), list),
          "Capacity stations are required")
    supplied = payload["stations"]
    check(len(supplied) == len(STATIONS), "Provide crew counts for all seven stations")
    values = {}
    for item in supplied:
        check(isinstance(item, dict) and item.get("stationKey") in STATIONS,
              "Invalid capacity station")
        crew = item.get("crew")
        check(isinstance(crew, int) and not isinstance(crew, bool) and 0 <= crew <= 99,
              "Crew count must be from 0 to 99")
        check(item["stationKey"] not in values, "Duplicate capacity station")
        values[item["stationKey"]] = crew
    check(set(values) == set(STATIONS), "Provide each capacity station once")
    with store.transaction() as q:
        q("DELETE FROM CapacitySettings")
        for key in STATIONS:
            q("INSERT INTO CapacitySettings(stationKey,crew) VALUES(@station,@crew)",
              {"station": key, "crew": values[key]})
    return get_capacity(user)
