"""Small GitHub API client. Authentication stays in Git Credential Manager."""
import argparse
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request


def request(method, route, payload=None, authenticated=False):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "english-notebook-yana"}
    if authenticated:
        credential = subprocess.run(
            ["git", "credential", "fill"],
            input="protocol=https\nhost=github.com\n\n",
            text=True, capture_output=True, check=True,
            env={**os.environ, "GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"},
        )
        values = dict(line.split("=", 1) for line in credential.stdout.splitlines() if "=" in line)
        headers["Authorization"] = "Bearer " + values["password"]
    body = None if payload is None else json.dumps(payload).encode()
    if body:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request("https://api.github.com" + route, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            text = response.read().decode()
            return json.loads(text) if text else {}
    except urllib.error.HTTPError as error:
        message = json.loads(error.read().decode()).get("message", str(error.code))
        raise RuntimeError(f"GitHub {error.code}: {message}") from None


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("method")
    parser.add_argument("route")
    parser.add_argument("--auth", action="store_true")
    args = parser.parse_args()
    payload = json.load(sys.stdin) if args.method not in ("GET", "DELETE") else None
    try:
        result = request(args.method, args.route, payload, args.auth)
        if args.route == "/user":
            result = {"login": result["login"], "html_url": result["html_url"]}
        print(json.dumps(result, ensure_ascii=False))
    except (RuntimeError, OSError, subprocess.CalledProcessError, KeyError) as error:
        sys.exit(str(error) if not isinstance(error, subprocess.CalledProcessError) else "Git credential access failed.")
