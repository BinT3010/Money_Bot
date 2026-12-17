"""Server-side client for an explicitly configured chat-completions endpoint."""

import json
import os
import re
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class _NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # A redirect could send the Authorization header to a different service.
        return None


def configured_chat_settings():
    endpoint = os.environ.get("MONEY_CHAT_AI_URL", "").strip()
    model = os.environ.get("MONEY_CHAT_AI_MODEL", "").strip()
    if not endpoint or not model:
        return None
    key_path = os.environ.get("MONEY_CHAT_AI_KEY_FILE", "").strip()
    if not key_path:
        return endpoint, model, os.environ.get("MONEY_CHAT_AI_KEY", "").strip()
    try:
        with Path(key_path).expanduser().open(encoding="ascii") as secret_file:
            raw_key = secret_file.read(4097)
    except (OSError, UnicodeError):
        raise ValueError("Cannot read the LLM key file.") from None
    key = raw_key.strip()
    if not key or len(raw_key) > 4096:
        raise ValueError("Invalid LLM key file.")
    return endpoint, model, key


class ChatCompletions:
    def __init__(self, endpoint, model, api_key):
        url = urlsplit(endpoint)
        loopback = url.hostname in {"localhost", "127.0.0.1", "::1"}
        if (not url.hostname or url.port == 0 or url.username is not None or url.password is not None or url.fragment
                or (url.scheme != "https" and not (loopback and url.scheme == "http"))):
            raise ValueError("Use an HTTPS LLM endpoint or a loopback HTTP endpoint.")
        if api_key and (api_key in endpoint or any(not "!" <= ch <= "~" for ch in api_key)):
            raise ValueError("Invalid LLM API key configuration.")
        self._endpoint = endpoint
        self._model = model
        self._api_key = api_key

    def complete_json(self, instruction, text):
        payload = {"model": self._model, "messages": [
            {"role": "system", "content": instruction},
            {"role": "user", "content": text},
        ], "temperature": 0, "stream": False}
        headers = {"Content-Type": "application/json", "User-Agent": "MoneyBot/2.0.0"}
        if self._api_key:
            headers["Authorization"] = "Bearer " + self._api_key
        request = Request(self._endpoint, json.dumps(payload).encode(), headers)
        try:
            with build_opener(_NoRedirects()).open(request, timeout=15) as response:
                raw = response.read(100_001)
        except HTTPError as error:
            error.close()
            if 300 <= error.code < 400:
                raise ValueError("The LLM endpoint redirected the request.") from None
            raise ValueError(f"The LLM endpoint returned HTTP {error.code}.") from None
        except (OSError, HTTPException, ValueError):
            raise ValueError("Could not reach the LLM endpoint.") from None
        if len(raw) > 100_000:
            raise ValueError("The LLM response exceeded the size limit.")
        try:
            content = json.loads(raw)["choices"][0]["message"]["content"]
            if isinstance(content, str):
                fenced = re.fullmatch(r"```(?:json)?[ \t]*\r?\n(.*)\r?\n```", content.strip(), re.I | re.S)
                if fenced:
                    content = fenced.group(1)
            return json.loads(content)
        except (ValueError, TypeError, KeyError, IndexError):
            raise ValueError("The LLM returned an invalid chat-completions JSON response.") from None
