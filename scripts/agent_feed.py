"""Read the provider-neutral Mac mini interchange file for the owner dashboard."""
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

PROVIDERS = {"orca": "Orca", "paseo": "Paseo", "herdr": "herdr"}
IDENTITIES = ("rodi", "jarvis", "yul", "ludwig", "anne", "argos")
STATES = {"idle", "working", "review", "offline"}


def read_feed(path, now=None):
    data = {}
    if path is not None:
        with Path(path).open("rb") as stream:
            raw = stream.read(65537)
        if len(raw) > 65536:
            raise ValueError("feed too large")
        payload = json.loads(raw)
        if not isinstance(payload, dict) or not isinstance(payload.get("providers"), dict):
            raise ValueError("invalid feed")
        data = payload["providers"]
    now = now or datetime.now(timezone.utc)
    providers = []
    for key, name in PROVIDERS.items():
        source = data.get(key)
        source = source if isinstance(source, dict) else {}
        seen = source.get("observedAt")
        try:
            date = datetime.fromisoformat(seen.replace("Z", "+00:00"))
            if date.utcoffset() is None:
                raise ValueError("timezone required")
            age = (now - date).total_seconds()
            state = "current" if -5 <= age <= 180 else "stale"
        except (AttributeError, ValueError, TypeError, OverflowError):
            seen, state = None, "unconfigured"
        url = source.get("url")
        try:
            parsed = urlsplit(url if isinstance(url, str) else "")
            if parsed.scheme != "https" or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.query or parsed.fragment:
                url = None
        except ValueError:
            url = None
        entries = source.get("agents", {})
        agents = {k: entries[k] for k in IDENTITIES if isinstance(entries, dict)
                  and isinstance(entries.get(k), str) and entries[k] in STATES}
        providers.append(dict(key=key, name=name, observedAt=seen, state=state, agents=agents, url=url))
    return {"providers": providers}
