"""Accuracy test: asks your real app 50 questions and scores the answers.

Run from the backend folder:  python -m evals.run_eval

It uses your real documents and your Gemini limit. Progress is saved after every
question, so if the limit runs out, run the same command later to carry on.
To start again from question 1:  python -m evals.run_eval --fresh
"""

import json
import re
import statistics
import sys
import time
from pathlib import Path

from fastapi import HTTPException

from app import chat as chat_module
from app.chat import NOT_FOUND, Question, chat
from app.db import get_connection

FOLDER = Path(__file__).parent
RESULTS = FOLDER / "results.json"
PAUSE = 5  # seconds between questions, to stay under the per-minute limit
RETRY_WAITS = [30, 60]  # seconds to wait after a Gemini error


def contains(answer, phrase):
    """Finds a whole word or phrase, so "5" does not match "15"."""
    text = answer.lower().replace("a.m.", "am").replace("p.m.", "pm")
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    return re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", text) is not None


def score(item, reply):
    if item["source"] is None:
        return {"correct": reply == NOT_FOUND}
    return {
        "correct": all(
            any(contains(reply["answer"], phrase) for phrase in choices)
            for choices in item["must_include"]
        ),
        "source_correct": item["source"] in reply["sources"],
    }


def ask(item):
    """Returns the reply and the seconds taken, or None if Gemini keeps failing."""
    for wait in [*RETRY_WAITS, None]:
        start = time.perf_counter()
        try:
            user = {"id": 0, "role": item["role"], "department": None}
            reply = chat(Question(question=item["question"]), user)
            return reply, time.perf_counter() - start
        except HTTPException as error:
            print(f"    {error.detail}")
            if wait is None:
                return None
            print(f"    Waiting {wait} seconds...")
            time.sleep(wait)


def check_documents(questions):
    needed = {(item["source"], item["role"]) for item in questions if item["source"]}
    with get_connection() as conn:
        rows = conn.execute("SELECT title, allowed_roles FROM documents").fetchall()
    allowed = {title: roles for title, roles in rows}
    for title, role in sorted(needed):
        if role not in allowed.get(title, []):
            sys.exit(f'Stopped: "{title}" is missing, or {role} cannot read it.')


def percent(rows, key="correct"):
    passed = sum(row[key] for row in rows)
    return f"{passed}/{len(rows)} ({100 * passed / len(rows):.0f}%)" if rows else "none yet"


def main():
    questions = json.loads((FOLDER / "questions.json").read_text(encoding="utf-8"))
    check_documents(questions)
    chat_module.DAILY_LIMIT = len(questions) * 10  # the daily limit is for people

    results = []
    if RESULTS.exists() and "--fresh" not in sys.argv:
        results = json.loads(RESULTS.read_text(encoding="utf-8"))
    finished = {row["id"] for row in results}

    for item in questions:
        if item["id"] in finished:
            continue
        print(f'{item["id"]:>2}/{len(questions)} [{item["role"]}] {item["question"]}')
        outcome = ask(item)
        if outcome is None:
            print("\nGemini is not available. Run the same command later to carry on.")
            break
        reply, seconds = outcome
        row = {**item, **reply, "seconds": round(seconds, 2), **score(item, reply)}
        results.append(row)
        RESULTS.write_text(json.dumps(results, indent=2), encoding="utf-8")
        print("    correct" if row["correct"] else f'    WRONG: {reply["answer"]}')
        time.sleep(PAUSE)

    if not results:
        return
    answerable = [row for row in results if row["source"]]
    staff_only = [row for row in results if row.get("should_refuse") == "staff only"]
    missing = [row for row in results if row.get("should_refuse") == "not in documents"]
    times = [row["seconds"] for row in results]
    print(f"\n===== Results: {len(results)} of {len(questions)} questions =====")
    print(f"Overall correct:              {percent(results)}")
    print(f"Answered correctly:           {percent(answerable)}")
    print(f"Right source shown:           {percent(answerable, 'source_correct')}")
    print(f"Staff-only info refused:      {percent(staff_only)}")
    print(f"Unknown questions refused:    {percent(missing)}")
    print(f"Typical answer time:          {statistics.median(times):.1f} seconds")
    print(f"Slowest answer:               {max(times):.1f} seconds")


if __name__ == "__main__":
    main()
