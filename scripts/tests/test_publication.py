"""Checks for source export, stable records, and publication isolation."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import export_preview as exporter
import publish_content as publisher


class PublicationTests(unittest.TestCase):
    def test_new_lesson_exports_with_homework_without_changing_demo(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)

            def write(name, content):
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")

            write("vocabulary/vocabulary.md", """| Слово / выражение | Перевод | Пример | Успехи | Статус | Дата |
|---|---|---|---|---|---|
| tea | чай | A cup of tea. | 0 | новая | — |

| Демослово | Перевод | Пример |
|---|---|---|
""")
            write("progress/topics.md", """| Ключ | Форма | Когда | Пример | Связь |
|---|---|---|---|---|
| need-to | I need to … | Дела | I need to go. | — |
| my-name-is | My name is … | Знакомство | My name is Yana. | — |

| Демоключ | Форма | Когда | Пример |
|---|---|---|---|
""")
            write("course/student.md", "Private notes stay here.\n\n## Для приложения\n\n```json\n" +
                  json.dumps(dict(name="Яна", occupation="", goal="", interests=["Кино"])) + "\n```\n")
            lesson = dict(title="Example", situations="Tea", result="Independent answer",
                          practice="New situation", words=["tea"], patterns=["need-to"], review=["tea"], interests=["Кино"])
            for day, ident, demo in [("2026-12-12", "L001", True), ("2026-12-13", "L002", False)]:
                data = {**lesson, "demo": demo, "patterns": ["my-name-is"] if demo else ["need-to"]}
                write(f"lessons/2026/{day}.md", f"# {ident}\n\n## Для приложения\n\n```json\n" +
                      json.dumps(data) + "\n```\n")
            write("homework/2026/2026-12-13.md",
                  "## Три ситуации без готового ответа\n\n1. Ask for tea.\n2. Explain a plan.\n3. Offer help.\n")
            with patch.object(exporter, "ROOT", root):
                snapshot = exporter.build()
            actual, demo = snapshot["lessons"]
            self.assertEqual(actual["id"], "L002")
            self.assertFalse(actual.get("demo", False))
            self.assertTrue(demo["demo"])
            self.assertEqual(len(actual["homework"]), 3)
            self.assertEqual(actual["words"], ["tea"])
            self.assertEqual(actual["interests"], ["Кино"])
            self.assertEqual(snapshot["profile"]["interests"], ["Кино"])
            self.assertNotIn("Private notes", json.dumps(snapshot))
            self.assertTrue(all(item["initialStage"] == "new" for item in snapshot["words"]))
            patterns = {item["id"]: item for item in snapshot["patterns"]}
            self.assertEqual(patterns["need-to"]["status"], "в работе")
            self.assertEqual(patterns["need-to"]["practiceDays"], 1)
            self.assertEqual(patterns["my-name-is"]["status"], "новая")
            self.assertNotIn("practiceDays", patterns["my-name-is"])

    def test_merge_preserves_initial_state_and_adds_new_content(self):
        old = {"words": [dict(id="tea", en="tea", status="в работе", initialStage="archived")],
               "patterns": [], "lessons": []}
        fresh = {"words": [dict(id="tea", en="tea", status="новая", initialStage="new"),
                             dict(id="water", en="water", status="новая", initialStage="new")],
                 "patterns": [], "lessons": []}
        merged = exporter.merge_snapshot(old, fresh)
        self.assertEqual(merged["words"][0]["initialStage"], "archived")
        self.assertEqual(merged["words"][1]["initialStage"], "new")
        self.assertEqual(exporter.merge_snapshot(merged, fresh), merged)

    def test_changed_stable_id_is_rejected(self):
        old = {"words": [dict(id="tea", en="tea")], "patterns": [], "lessons": []}
        fresh = {"words": [dict(id="renamed-tea", en="tea")], "patterns": [], "lessons": []}
        with self.assertRaisesRegex(ValueError, "Changed stable ID"):
            exporter.merge_snapshot(old, fresh)

    def test_profile_updates_without_resetting_existing_material(self):
        old = {"profile": {"name": "Яна", "interests": []},
               "words": [dict(id="tea", en="tea", initialStage="archived")], "patterns": [], "lessons": []}
        fresh = {"profile": {"name": "Яна", "occupation": "", "goal": "", "interests": ["Кино"]},
                 "words": [], "patterns": [], "lessons": []}
        result = exporter.merge_snapshot(old, fresh)
        self.assertEqual(result["profile"]["interests"], ["Кино"])
        self.assertEqual(result["words"][0]["initialStage"], "archived")

    def test_private_profile_fields_cannot_be_exported(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "course").mkdir()
            profile = dict(name="Яна", occupation="", goal="", interests=[], private_notes="Must stay local")
            (root / "course/student.md").write_text(
                "## Для приложения\n\n```json\n" + json.dumps(profile) + "\n```", encoding="utf-8")
            with patch.object(exporter, "ROOT", root), self.assertRaisesRegex(ValueError, "допустимы только"):
                exporter.build()

    def test_wrong_push_destination_is_rejected_before_any_export(self):
        correct = f"https://github.com/{publisher.REPO}.git"
        with patch.object(publisher, "git", side_effect=[correct, "https://github.com/example/other.git"]), \
                patch.object(publisher, "build") as build:
            with self.assertRaises(RuntimeError):
                publisher.publish()
            build.assert_not_called()

    def test_nightly_retry_cannot_push_unrelated_app_commits(self):
        with patch.object(publisher, "git", return_value="content/course.json\nsrc/App.vue"):
            with self.assertRaisesRegex(RuntimeError, "изменения приложения"):
                publisher.validate_content_push("abc")
        with patch.object(publisher, "git", return_value="content/course.json\ncontent/course.json"):
            publisher.validate_content_push("abc")


if __name__ == "__main__":
    unittest.main()
