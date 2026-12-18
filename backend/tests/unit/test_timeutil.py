from datetime import datetime, timedelta, timezone

from common import timeutil as tu

IST = timezone(timedelta(hours=5, minutes=30))


def d(day, h, m=0):
    return datetime(2026, 12, day, h, m, tzinfo=IST)


def test_ist_offset():
    assert tu.IST.utcoffset(None) == timedelta(hours=5, minutes=30)
    assert tu.now().utcoffset() == timedelta(hours=5, minutes=30)


def test_night_id_before_noon_is_previous_date():
    assert tu.night_id(d(20, 11, 59)) == "2026-12-19"


def test_night_id_at_noon_is_same_date():
    assert tu.night_id(d(20, 12, 0)) == "2026-12-20"


def test_night_id_one_am_is_previous_date():
    assert tu.night_id(d(20, 1, 0)) == "2026-12-19"


def test_night_id_late_evening():
    assert tu.night_id(d(19, 23, 30)) == "2026-12-19"


def test_resolve_deadline_later_today():
    r = tu.resolve_deadline("22:00", d(19, 18))
    assert (r.day, r.hour, r.minute) == (19, 22, 0)
    assert r.utcoffset() == timedelta(hours=5, minutes=30)


def test_resolve_deadline_earlier_means_tomorrow():
    r = tu.resolve_deadline("01:30", d(19, 23))
    assert (r.day, r.hour, r.minute) == (20, 1, 30)


def test_window_seconds_between():
    now = d(19, 18)
    assert tu.window_seconds(now + timedelta(hours=1), now) == 3600 + 1800


def test_window_seconds_clamps():
    now = d(19, 18)
    assert tu.window_seconds(now - timedelta(hours=2), now) == 900
    assert tu.window_seconds(now + timedelta(hours=30), now) == 21600


def test_minutes_left_floor_and_negative():
    now = d(19, 18)
    assert tu.minutes_left(now + timedelta(minutes=90, seconds=59), now) == 90
    assert tu.minutes_left(now - timedelta(minutes=10), now) == -10


def test_iso_format_seconds_with_offset():
    assert tu.iso(d(19, 23, 0)) == "2026-12-19T23:00:00+05:30"
