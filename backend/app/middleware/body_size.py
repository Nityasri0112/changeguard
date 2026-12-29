import json

from starlette.types import ASGIApp, Receive, Scope, Send

_413_BODY = json.dumps({"detail": "Request body too large."}).encode()
_413_HEADERS = [
    (b"content-type", b"application/json"),
    (b"content-length", str(len(_413_BODY)).encode()),
]


class BodySizeLimitMiddleware:
    """ASGI middleware that enforces a maximum request body size.

    Counts actual bytes received from the client, including chunked requests
    that arrive without a Content-Length header. Returns HTTP 413 when the
    limit is exceeded.

    Only applied to paths that start with one of the configured prefixes.
    Other endpoints pass through without any body buffering.

    Args:
        app: The next ASGI application in the chain.
        max_bytes: Maximum allowed request body size in bytes.
        path_prefixes: Tuple of URL path prefixes to apply the limit to.
    """

    def __init__(
        self,
        app: ASGIApp,
        max_bytes: int,
        path_prefixes: tuple[str, ...] = ("/",),
    ) -> None:
        self.app = app
        self.max_bytes = max_bytes
        self.path_prefixes = path_prefixes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path: str = scope.get("path", "")
        if not any(path.startswith(prefix) for prefix in self.path_prefixes):
            await self.app(scope, receive, send)
            return

        total_bytes = 0
        limit_exceeded = False
        buffered: list[bytes] = []

        async def limited_receive() -> dict:
            nonlocal total_bytes, limit_exceeded

            message = await receive()

            if message["type"] != "http.request":
                return message

            chunk: bytes = message.get("body", b"")
            total_bytes += len(chunk)

            if total_bytes > self.max_bytes:
                limit_exceeded = True
                # Return an empty terminal message so FastAPI stops reading.
                return {"type": "http.request", "body": b"", "more_body": False}

            buffered.append(chunk)
            return message

        if limit_exceeded:
            await self._send_413(send)
            return

        # Wrap the app call so we can intercept after the first receive.
        responded = False

        async def checking_receive() -> dict:
            nonlocal limit_exceeded
            message = await limited_receive()
            return message

        async def checking_send(message: dict) -> None:
            nonlocal responded
            if limit_exceeded and not responded:
                responded = True
                await self._send_413(send)
                return
            await send(message)

        await self.app(scope, checking_receive, checking_send)

        if limit_exceeded and not responded:
            await self._send_413(send)

    @staticmethod
    async def _send_413(send: Send) -> None:
        await send({
            "type": "http.response.start",
            "status": 413,
            "headers": _413_HEADERS,
        })
        await send({
            "type": "http.response.body",
            "body": _413_BODY,
            "more_body": False,
        })
