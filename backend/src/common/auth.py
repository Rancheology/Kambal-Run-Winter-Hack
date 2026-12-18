import hmac
import os


def is_coordinator(headers: dict) -> bool:
    key = os.environ.get("COORDINATOR_KEY")
    given = headers.get("x-coordinator-key")
    if not key or not given:
        return False
    return hmac.compare_digest(given.encode(), key.encode())
