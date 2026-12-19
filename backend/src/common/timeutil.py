from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))


def now() -> datetime:
    return datetime.now(IST)


def iso(dt: datetime) -> str:
    return dt.astimezone(IST).isoformat(timespec="seconds")


def night_id(now: datetime) -> str:
    # The night switches at noon IST, so 1 AM still belongs to the previous date.
    return (now.astimezone(IST) - timedelta(hours=12)).date().isoformat()


def resolve_deadline(hhmm: str, now: datetime) -> datetime:
    now = now.astimezone(IST)
    if hhmm == "24:00":  # the model's "midnight"; keep it on the same night
        hhmm = "23:59"
    hour, minute = map(int, hhmm.split(":"))
    deadline = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    return deadline if deadline >= now else deadline + timedelta(days=1)


def window_seconds(deadline: datetime, now: datetime) -> int:
    return max(900, min(21600, int((deadline - now).total_seconds()) + 1800))


def minutes_left(deadline: datetime, now: datetime) -> int:
    return int((deadline - now).total_seconds() // 60)
