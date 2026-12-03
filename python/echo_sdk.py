"""Standard-library clients for the ECHO SDK gateway and paired Echo Link."""

import http.client
import json
import re
import ssl
from contextlib import contextmanager
from urllib.parse import parse_qs, quote, unquote, urlencode, urlsplit
from uuid import uuid4

_UNSET = object()
_MAX_BODY = 34 * 1024 * 1024
_MAX_EVENT = 1024 * 1024
_TOKEN = re.compile(r"[A-Za-z0-9_-]{43}\Z")
_GATEWAY = "/echo-sdk/v1/"
_LINK = re.compile(r"/echo-link/(?:v1|v2|peer/v1)/[A-Za-z0-9%_./-]+\Z")


class EchoError(Exception):
    """A gateway or device rejected a request."""

    def __init__(self, status: int, code: str | None = None):
        self.status = status
        self.code = code
        super().__init__(code or f"http_{status}")


def _origin(value):
    url = urlsplit(value)
    if (url.scheme not in ("http", "https") or not url.hostname
            or url.username is not None or url.password is not None
            or url.path not in ("", "/") or url.query or url.fragment or url.port == 0):
        raise ValueError("Expected an HTTP(S) origin.")
    return url.scheme, url.hostname, url.port or (443 if url.scheme == "https" else 80)


class _HTTP:
    def __init__(self, origin, headers, timeout, context):
        self.origin = origin
        self.endpoint = _origin(origin)
        self.headers = headers
        self.timeout = timeout
        self.context = context

    @contextmanager
    def open(self, path, *, method="GET", query=None, body=_UNSET, binary=False):
        scheme, host, port = self.endpoint
        if scheme == "https":
            connection = http.client.HTTPSConnection(host, port, timeout=self.timeout, context=self.context)
        else:
            connection = http.client.HTTPConnection(host, port, timeout=self.timeout)
        target = path + ("?" + urlencode(query) if query else "")
        headers = self.headers.copy()
        wire_body = None
        if body is not _UNSET:
            headers["Content-Type"] = "application/msgpack" if binary else "application/json"
            wire_body = body if binary else json.dumps(body).encode("utf-8")
        try:
            connection.request(method, target, wire_body, headers)
            response = connection.getresponse()
            if not 200 <= response.status < 300:
                try:
                    error = json.loads(response.read(64 * 1024)).get("error")
                    code = error.get("code") if isinstance(error, dict) else error
                except (ValueError, AttributeError):
                    code = None
                raise EchoError(response.status, code)
            yield response
        finally:
            connection.close()

    def json(self, path, **options):
        with self.open(path, **options) as response:
            return json.loads(_body(response))

    def events(self, path, **options):
        with self.open(path, **options) as response:
            if response.getheader("Content-Type", "").partition(";")[0] != "text/event-stream":
                raise ValueError("Expected an ECHO event stream.")
            lines = []
            size = 0
            while line := response.readline(_MAX_EVENT + 1):
                if len(line) > _MAX_EVENT:
                    raise ValueError("ECHO event line exceeds 1 MiB.")
                line = line.rstrip(b"\r\n")
                if not line:
                    if lines:
                        event = json.loads(b"\n".join(lines))
                        if isinstance(event, dict) and event.get("error") == {"code": "core_stream_failed"}:
                            raise EchoError(502, "core_stream_failed")
                        yield event
                    lines = []
                    size = 0
                elif line.startswith(b"data:"):
                    size += len(line)
                    if size > _MAX_EVENT:
                        raise ValueError("ECHO event exceeds 1 MiB.")
                    lines.append(line[5:].removeprefix(b" "))


def _body(response):
    value = response.read(_MAX_BODY + 1)
    if len(value) > _MAX_BODY:
        raise ValueError("ECHO reply exceeds 34 MiB.")
    return value


class RemoteClient:
    """Use a read, control or owner credential issued by an SDK gateway."""

    def __init__(self, origin: str, token: str, *, zone: int | None = None,
                 timeout: float = 25, context: ssl.SSLContext | None = None):
        scheme, host, _ = _origin(origin)
        if scheme != "https" and host not in ("localhost", "127.0.0.1", "::1"):
            raise ValueError("Use HTTPS for a gateway outside loopback.")
        if not _TOKEN.fullmatch(token) or zone not in (None, 1, 2):
            raise ValueError("Expected a gateway token and playback zone 1 or 2.")
        self._http = _HTTP(origin, {"Authorization": f"Bearer {token}"}, timeout, context)
        self._token = token
        self._query = {"zone": zone} if zone is not None else None

    def for_zone(self, zone: int):
        return RemoteClient(self._http.origin, self._token, zone=zone,
                            timeout=self._http.timeout, context=self._http.context)

    def capabilities(self):
        return self._http.json(_GATEWAY + "capabilities", query=self._query)

    def snapshot(self):
        return self._http.json(_GATEWAY + "snapshot", query=self._query)

    def call(self, method: str, input=None):
        return self._http.json(_GATEWAY + "call", method="POST", query=self._query,
                               body={"method": method, "input": input})["value"]

    def owner(self, request: dict):
        return self._http.json(_GATEWAY + "owner", method="POST", query=self._query, body=request)["value"]

    def events(self, name: str = "playback"):
        if name not in ("playback", "discovery", "levels", "workspace"):
            raise ValueError("Unknown gateway event stream.")
        return self._http.events(_GATEWAY + "events/" + name, query=self._query)

    def scan(self, task: dict):
        return self._http.events(_GATEWAY + "owner/scan", method="POST", query=self._query, body={"task": task})

    def album_loudness(self, album_id: str, *, force: bool = False):
        return self._http.events(_GATEWAY + "owner/album-loudness", method="POST", query=self._query,
                                 body={"id": album_id, "force": force})

    def track_tags(self, payload: bytes):
        if not isinstance(payload, bytes) or not 0 < len(payload) <= _MAX_BODY:
            raise ValueError("Expected a nonempty MessagePack payload up to 34 MiB.")
        with self._http.open(_GATEWAY + "owner/track-tags", method="POST", query=self._query,
                             body=payload, binary=True) as response:
            return _body(response)

    def provider_events(self, contributions: dict):
        """Register sources and commands until this event stream closes."""
        return self._http.events(_GATEWAY + "providers", method="POST", query=self._query, body=contributions)

    def provider_reply(self, session_id: str, request_id: int, value=_UNSET, *, error: str | None = None):
        if (value is _UNSET) == (error is None):
            raise ValueError("Supply exactly one provider result or error.")
        reply = {"id": request_id, "error": error} if error is not None else {"id": request_id, "value": value}
        return self._provider_send(session_id, reply)

    def provider_release(self, session_id: str):
        return self._provider_send(session_id, {"type": "release"})

    def _provider_send(self, session_id: str, body: dict):
        if not re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", session_id):
            raise ValueError("Expected the provider session ID from the ready event.")
        return self._http.json(f"{_GATEWAY}providers/{session_id}/reply", method="POST", query=self._query, body=body)


def pair_echo_link(link: str, client_name: str, *, platform: str = "python",
                   timeout: float = 10, context: ssl.SSLContext | None = None):
    """Exchange a user-provided pairing link once and return a reusable device grant."""
    url = urlsplit(link)
    page_origin = None
    if url.scheme in ("http", "https"):
        if url.path.rstrip("/") not in ("/echo-link/v2/remote", "/echo-link/v2/big-screen"):
            raise ValueError("Expected an Echo Link pairing page.")
        page_origin = _origin(f"{url.scheme}://{url.netloc}")
        url = urlsplit(parse_qs(url.fragment).get("pair", [""])[0])
    parts = parse_qs(url.query)
    get = lambda key, default="": parts.get(key, [default])[0]
    scheme, host, port = get("scheme", "http"), get("host"), get("port")
    if (url.scheme != "echo" or url.netloc != "pair" or get("version") != "2"
            or scheme not in ("http", "https")
            or not re.fullmatch(r"(?:[A-Za-z0-9._-]+|\[[a-fA-F0-9:]+\])", host)
            or not re.fullmatch(r"[0-9]{1,5}", port) or not 1 <= int(port) <= 65535
            or not get("pairingId") or not get("secret") or not client_name.strip()):
        raise ValueError("Invalid Echo Link v2 pairing request.")
    origin = f"{scheme}://{host}:{port}"
    if page_origin is not None and page_origin != _origin(origin):
        raise ValueError("The pairing address differs from the pairing page origin.")
    client = _HTTP(origin, {}, timeout, context)
    grant = client.json("/echo-link/v2/pair", method="POST", body={
        "pairingId": get("pairingId"), "secret": get("secret"), "clientName": client_name, "platform": platform,
    })
    return {**grant, "origin": origin}


class EchoLinkClient:
    """Use an Echo Link pairing grant directly, or read a LAN sharing bridge."""

    def __init__(self, origin: str, access_token: str | None = None, *, direct: bool = False,
                 timeout: float = 25, context: ssl.SSLContext | None = None):
        if direct:
            if access_token is not None:
                raise ValueError("Direct access and paired access are separate options.")
            headers = {"X-Echo-Link-Direct": "1", "X-Echo-Link-Version": "1"}
        else:
            if not access_token or not _TOKEN.fullmatch(access_token):
                raise ValueError("Expected an Echo Link access token.")
            headers = {"Authorization": f"Bearer {access_token}"}
        self._direct = direct
        self._http = _HTTP(origin, headers, timeout, context)

    def request(self, path: str, *, method="GET", query=None, body=_UNSET):
        if (not _LINK.fullmatch(path) or any(part in (".", "..") for part in unquote(path).split("/"))
                or (self._direct and path.startswith("/echo-link/v2/"))):
            raise ValueError("Expected an Echo Link route for this connection.")
        return self._http.json(path, method=method, query=query, body=body)

    def status(self):
        return self.request("/echo-link/v2/status")

    def queue(self, page: int = 1, *, clamp: bool = False, upcoming: bool = False):
        return self.request("/echo-link/v2/queue", query={"page": page, "clamp": int(clamp), "upcoming": int(upcoming)})

    def action(self, action: dict, *, request_id: str | None = None):
        return self.request("/echo-link/v2/actions/playback", method="POST",
                            body={**action, "requestId": request_id if request_id is not None else uuid4().hex})

    def catalog(self, **query):
        return self.request("/echo-link/peer/v1/catalog", query={key: value for key, value in query.items() if value is not None})

    def stream(self, track_id: str, *, source_range: bool = False, accept_dsd: bool = False, accept_tta: bool = False):
        path = "/echo-link/v1/library/tracks/" + quote(track_id, safe="") + "/stream"
        return self.request(path, method="POST", body={"target": "phone", "sourceRange": int(source_range),
                                                      "acceptDsd": accept_dsd, "acceptTta": accept_tta})

    def events(self):
        if self._direct:
            raise ValueError("Echo Link event streams require pairing.")
        return self._http.events("/echo-link/v2/events")
