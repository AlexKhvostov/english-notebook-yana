"""Build the course snapshot consumed by the Vue application."""
import json
import os
import re
import sys
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP_TARGET = ROOT / "web-app/content/course.json"


def read(path):
    return path.read_text(encoding="utf-8-sig")


def rows(text, heading, columns):
    lines = text.splitlines()
    start = next(i for i, line in enumerate(lines) if line.startswith("| " + heading + " |"))
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        cells = [item.strip() for item in line.strip().strip("|").split("|")]
        allowed_columns = (columns,) if isinstance(columns, int) else columns
        if len(cells) not in allowed_columns or not all(cells):
            raise ValueError(f"Неверные поля таблицы {heading}: {line}")
        yield cells


def key(value):
    return re.sub("[^a-z0-9]+", "-", value.lower()).strip("-")


def unique(items, field):
    values = [item[field] for item in items]
    if not all(values) or len(set(values)) != len(values):
        raise ValueError(f"Пустые или повторные значения поля {field}")


def merge_snapshot(published, fresh):
    result = {}
    if "profile" in fresh or "profile" in published:
        result["profile"] = fresh.get("profile", published.get("profile"))
    for group in ("words", "patterns", "lessons"):
        old = {item["id"]: item for item in published[group]}
        if len(old) != len(published[group]):
            raise ValueError(f"Duplicate published IDs in {group}")
        updated = {item["id"]: item for item in fresh[group]}
        for ident, item in updated.items():
            if group != "lessons":
                # One English entry must retain one ID across releases.
                matches = [key for key, prior in old.items() if prior["en"] == item["en"]]
                if matches and ident not in matches:
                    raise ValueError(f"Changed stable ID: {item['en']}")
                if ident in old:
                    item = {**item, "initialStage": old[ident].get("initialStage",
                            "new" if old[ident].get("status") == "новая" else "working")}
            old[ident] = item
        result[group] = list(old.values())
    result["lessons"].sort(key=lambda item: item["date"], reverse=True)
    dates = [lesson["date"] for lesson in result["lessons"]]
    if len(dates) != len(set(dates)):
        raise ValueError("Duplicate lesson dates after merging")
    return result


def interest_list(values):
    if not isinstance(values, list) or not all(isinstance(value, str) and value.strip() for value in values):
        raise ValueError("interests должен быть списком непустых строк")
    result = [value.strip() for value in values]
    if len({value.casefold() for value in result}) != len(result):
        raise ValueError("Повторный интерес")
    return result


def build():
    profile = dict(name="Яна", occupation="", goal="", interests=[])
    student = ROOT / "course/student.md"
    if student.exists():
        block = re.search(r"^## Для приложения\s+.*?```json\s*(.*?)\s*```", read(student), re.M | re.S)
        if not block:
            raise ValueError("Заполните выбранный публичный блок профиля в course/student.md")
        data = json.loads(block[1])
        if not isinstance(data, dict) or set(data) != set(profile):
            raise ValueError("Профиль: допустимы только name, occupation, goal, interests")
        for field in ("name", "occupation", "goal"):
            if not isinstance(data[field], str):
                raise ValueError(f"Профиль: {field} должен быть строкой")
            profile[field] = data[field].strip()
        if not profile["name"]:
            raise ValueError("Профиль: укажите имя")
        profile["interests"] = interest_list(data["interests"])
    vocab = {}
    for en, ru, example, wins, status, _ in rows(read(ROOT / "vocabulary/vocabulary.md"), "Слово / выражение", 6):
        if en in vocab:
            raise ValueError(f"Повторная запись: {en}")
        wins = int(wins)
        if wins < 0 or status not in ("новая", "в работе", "на проверке", "закреплена"):
            raise ValueError(f"Проверьте статус и счётчик: {en}")
        vocab[en] = dict(id=key(en), en=en, ru=ru, example=example, wins=wins, status=status)
    patterns, linked = [], set()
    for cells in rows(read(ROOT / "progress/topics.md"), "Ключ", (5, 6)):
        if len(cells) == 6:
            ident, en, ru, usage, example, source = cells
        else:
            ident, en, ru, example, source = cells
            usage = ""
        pattern = dict(id=ident, en=en, ru=ru, example=example, wins=0, status="новая")
        if usage:
            pattern["usage"] = usage
        if source != "—":
            if source in linked:
                raise ValueError(f"Повторная связь конструкции: {source}")
            item = vocab[source]
            linked.add(source)
            pattern.update(example=item["example"], wins=item["wins"], status=item["status"])
        patterns.append(pattern)
    words = [item for en, item in vocab.items() if en not in linked]
    for en, ru, example in rows(read(ROOT / "vocabulary/vocabulary.md"), "Демослово", 3):
        item = dict(id=key(en), en=en, ru=ru, example=example, demo=True, wins=0, status="новая", initialStage="new")
        vocab[en] = item
        words.append(item)
    for ident, en, ru, example in rows(read(ROOT / "progress/topics.md"), "Демоключ", 4):
        patterns.append(dict(id=ident, en=en, ru=ru, example=example, demo=True, wins=0, status="новая", initialStage="new"))
    for item in words + patterns:
        item.setdefault("initialStage", "new" if item.get("status") == "новая" else "working")
    unique(words, "id")
    unique(patterns, "id")
    word_ids = {item["id"] for item in words}
    pattern_ids = {item["id"] for item in patterns}
    lessons = []
    for path in sorted((ROOT / "lessons").glob("[0-9][0-9][0-9][0-9]/*.md"), reverse=True):
        text = read(path)
        day = date.fromisoformat(path.stem).isoformat()
        lesson_id = re.match(r"^# (L\d+)\b", text)
        if not lesson_id:
            raise ValueError(f"{path}: отсутствует ID урока в заголовке")
        lesson = dict(id=lesson_id[1], date=day, title="Занятие", words=[], patterns=[], review=[])
        if "## Для приложения" in text:
            block = re.search(r"^## Для приложения\s+```json\s*(.*?)\s*```", text, re.M | re.S)
            if not block:
                raise ValueError(f"{path}: заполните блок JSON")
            data = json.loads(block[1])
            if data.get("demo") is True:
                lesson["demo"] = True
            for field in ("title", "situations", "result", "practice"):
                if not isinstance(data[field], str) or not data[field].strip():
                    raise ValueError(f"{path}: заполните {field}")
                lesson[field] = data[field]
            for field in ("words", "review", "patterns"):
                values = data[field]
                if not isinstance(values, list) or not all(isinstance(v, str) for v in values):
                    raise ValueError(f"{path}: нужен список строк в {field}")
                ids = values if field == "patterns" else [vocab[v]["id"] for v in values]
                allowed = pattern_ids if field == "patterns" else word_ids
                if set(ids) - allowed or len(set(ids)) != len(ids):
                    raise ValueError(f"{path}: неверные ссылки в {field}: {ids}")
                lesson[field] = ids
            if "minutes" in data:
                if type(data["minutes"]) is not int or data["minutes"] <= 0:
                    raise ValueError(f"{path}: проверьте minutes")
                lesson["minutes"] = data["minutes"]
            if "interests" in data:
                lesson["interests"] = interest_list(data["interests"])
        homework = ROOT / "homework" / path.parent.name / path.name
        if homework.exists():
            section = re.search(r"^## Три ситуации без готового ответа\s+(.*?)(?=^## |\Z)", read(homework), re.M | re.S)
            if section:
                lesson["homework"] = re.findall(r"^\d+\. (.+)$", section[1], re.M)
        lessons.append(lesson)
    unique(lessons, "date")
    unique(lessons, "id")
    for pattern in patterns:
        dates = {lesson["date"] for lesson in lessons
                 if not lesson.get("demo") and pattern["id"] in lesson["patterns"]}
        if dates:
            pattern["practiceDays"] = len(dates)
            if pattern["status"] == "новая":
                pattern["status"] = "в работе"
                pattern["initialStage"] = "working"
    return dict(profile=profile, words=words, patterns=patterns, lessons=sorted(lessons, key=lambda item: item["date"], reverse=True))


def main():
    fresh = build()
    if APP_TARGET.exists():
        fresh = merge_snapshot(json.loads(read(APP_TARGET)), fresh)
    payload = json.dumps(fresh, ensure_ascii=False, indent=2)
    outputs = {APP_TARGET: payload + "\n"}
    for path, content in outputs.items():
        if "--check" in sys.argv:
            if not path.exists() or read(path) != content:
                raise ValueError("Снимок устарел. Запустите экспорт без --check.")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as out:
                out.write(content)
            os.replace(out.name, path)
        print("OK", path.name)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, StopIteration, OSError) as error:
        sys.exit(f"Ошибка экспорта: {error}")
