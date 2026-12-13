"""Coordinate course changes, GitHub Pages publication, and local receipts."""
import argparse
import contextlib
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

from export_preview import build, merge_snapshot
from github_api import request

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "web-app"
STATE = ROOT / "memory/publishing.json"
SITE = "https://alexkhvostov.github.io/english-notebook-yana/"
REPO = "AlexKhvostov/english-notebook-yana"
SNAPSHOT = APP / "content/course.json"


def now():
    return datetime.now(timezone(timedelta(hours=3))).isoformat(timespec="seconds")


def fingerprint():
    files = [ROOT / "vocabulary/vocabulary.md", ROOT / "progress/topics.md", ROOT / "progress/review-queue.md", ROOT / "course/student.md"]
    files += sorted((ROOT / "lessons").rglob("*.md"))
    files += sorted((ROOT / "homework").rglob("*.md"))
    digest = hashlib.sha256()
    for path in files:
        digest.update(path.relative_to(ROOT).as_posix().encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def read_state():
    return json.loads(STATE.read_text(encoding="utf-8-sig")) if STATE.exists() else {}


def atomic_write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as stream:
        stream.write(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    os.replace(stream.name, path)


def git(*args):
    return subprocess.run(["git", "-C", str(APP), *args], check=True, capture_output=True, text=True).stdout.strip()


def validate_destination():
    expected = f"https://github.com/{REPO}"
    for direction in ([], ["--push"]):
        urls = git("remote", "get-url", *direction, "--all", "origin").splitlines()
        if len(urls) != 1 or urls[0].removesuffix(".git") != expected:
            raise RuntimeError("Origin не соответствует репозиторию Яны. Публикация остановлена.")


def published_snapshot():
    req = urllib.request.Request(SITE + "course-snapshot.json?t=" + str(time.time_ns()),
                                 headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=45) as response:
        return json.load(response)


def validate_content_push(remote):
    # The scheduled permission covers content, including retries, never arbitrary
    # local app commits. Inspect every commit, not just the final combined diff.
    names = set(git("log", "--format=", "--name-only", f"{remote}..HEAD").splitlines()) - {""}
    if names - {"content/course.json"}:
        raise RuntimeError("Есть неотправленные изменения приложения. Вечерняя задача отправляет только учебный снимок.")


def mark():
    state = read_state()
    state.update(pending=True, marked_at=now(), source_hash=fingerprint())
    atomic_write(STATE, state)
    print("Есть неопубликованные материалы.")


def wait_for_site(expected):
    expected_bytes = json.dumps(expected, ensure_ascii=False, sort_keys=True)
    deadline = time.monotonic() + 900
    while time.monotonic() < deadline:
        try:
            actual = published_snapshot()
            if json.dumps(actual, ensure_ascii=False, sort_keys=True) == expected_bytes:
                return
        except (OSError, ValueError):
            pass
        runs = request("GET", f"/repos/{REPO}/actions/runs?head_sha={git('rev-parse', 'HEAD')}&per_page=5")
        failures = [run for run in runs.get("workflow_runs", [])
                    if run["conclusion"] in ("failure", "cancelled", "timed_out", "action_required")]
        if failures:
            raise RuntimeError("Pages failed: " + failures[0]["html_url"])
        print("Ожидаю обновление Pages.", flush=True)
        time.sleep(15)
    raise TimeoutError("Pages has not published the expected snapshot yet.")


def publish(first_release=False):
    validate_destination()
    state = read_state()
    before = fingerprint()
    fresh = build()
    baseline = {"words": [], "patterns": [], "lessons": []} if first_release else published_snapshot()
    merged = merge_snapshot(baseline, fresh)
    content_changed = json.dumps(baseline, sort_keys=True) != json.dumps(merged, sort_keys=True)
    if before != fingerprint():
        raise RuntimeError("Учебные файлы менялись во время экспорта. Повторите проверку.")
    atomic_write(SNAPSHOT, merged)
    if not first_release:
        if git("diff", "--cached", "--name-only"):
            raise RuntimeError("В Git уже есть подготовленные изменения. Автоматизация их не включает.")
        if git("diff", "--name-only", "--", "content/course.json"):
            npm = "npm.cmd" if os.name == "nt" else "npm"
            subprocess.run([npm, "run", "build"], cwd=APP, check=True)
            if before != fingerprint():
                raise RuntimeError("Материалы изменились во время сборки, публикация отложена.")
            git("add", "--", "content/course.json")
            git("commit", "-m", "Update learning content " + now()[:10])
        # Also retries a prior successful commit whose push failed.
        remote = git("ls-remote", "origin", "refs/heads/main").split()[0]
        unpushed = git("rev-parse", "HEAD") != remote
        if unpushed:
            validate_content_push(remote)
            git("push", "origin", "main")
        wait_for_site(merged)
    else:
        print("Первый снимок подготовлен. Отправка исходников выполняется отдельно.")
        return
    changed_during_publish = before != fingerprint()
    updated = content_changed or unpushed
    state = read_state()
    state.pop("error", None)
    state.update(pending=changed_during_publish, checked_at=now(),
                 published_at=now() if updated else state.get("published_at", now()), published_source_hash=before,
                 commit=git("rev-parse", "HEAD"), site_url=SITE,
                 result=("published" if updated else "unchanged") if not changed_during_publish else "published_with_new_pending_changes")
    atomic_write(STATE, state)
    print("Публикация проверена. Pending =", changed_during_publish)


@contextlib.contextmanager
def publication_lock():
    path = ROOT / "memory/publishing.lock"
    with path.open("a+b") as stream:
        stream.seek(0)
        if not stream.read(1):
            stream.write(b"0")
            stream.flush()
        stream.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["mark", "publish", "prepare-first"])
    args = parser.parse_args()
    try:
        if args.mode == "mark":
            mark()
        else:
            with publication_lock():
                publish(args.mode == "prepare-first")
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        state = read_state()
        state.update(pending=True, checked_at=now(), result="failed", error=str(error))
        atomic_write(STATE, state)
        sys.exit(str(error))
