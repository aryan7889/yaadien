"""Our Day: one question a listener can ask the person who told a story, such as "Who won the match?". It comes only from what
that person said, and a painful story gets none. When unsure there is no question."""
from concurrent.futures import ThreadPoolExecutor

import llm
import prompts
from question import _plain, usable

CHECKS = 2       # every reading must agree
IDEAS = 5
PART = 12_000    # letters the AI reads at once; a longer story is read in parts
TEXT, YES = {"type": "string"}, {"type": "boolean"}


def _thing(**fields):
    return {"type": "object", "additionalProperties": False, "required": list(fields), "properties": fields}


def _parts(sentences):
    """The numbered sentences in pieces the AI can read. None is left out."""
    parts = [""]
    for n, text in enumerate(sentences, 1):
        line = f"s{n}: {text}\n"
        if parts[-1] and len(parts[-1]) + len(line) > PART:
            parts.append("")
        parts[-1] += line
    return parts


def _place(sentence_id, sentences):
    """"s2" is sentence 1, counted from 0. None for anything that is not a sentence of this story."""
    number = sentence_id.strip().lower().removeprefix("s")
    return int(number) - 1 if number.isdecimal() and 1 <= int(number) <= len(sentences) else None


def allowed(idea, sentences):
    """(sentence number from 0, question), or None when the idea breaks a rule that code can check."""
    place = _place(idea["sentence_id"], sentences)
    if place is None or f" {_plain(idea['about'])} " not in f" {_plain(sentences[place])} ":
        return None  # it must come from exactly the sentence it names
    question = usable({"hurts": False, "about": idea["about"], "question": idea["question"]}, " ".join(sentences), [])
    return (place, question) if question else None


def find(client, sentences):
    """sentences: what was said, in order. Returns (sentence number from 0, question) or None. Raises when Sarvam gives no answer."""
    parts = _parts(sentences)
    with ThreadPoolExecutor(4) as pool:
        def everywhere(system, extra, schema, tries=CHECKS, **more):
            jobs = [pool.submit(llm.ask, client, system, part + extra, schema, lambda _: None, **more) for part in parts for _ in range(tries)]
            return [j.result() for j in jobs]

        if any(a["painful"] for a in everywhere(prompts.PAIN_SYSTEM, "", _thing(words=TEXT, painful=YES))):
            return None  # one reading is enough to stay quiet
        questions = _thing(questions={"type": "array", "items": _thing(sentence_id=TEXT, about=TEXT, question=TEXT)})
        tried = set()
        for more in ({}, {"temperature": 0.8}):  # a second round with freer ideas, when no idea of the first was good enough
            ideas = [i for a in everywhere(prompts.FOLLOW_UP_SYSTEM, "", questions, 1, **more) for i in a["questions"][:IDEAS]]
            for place, question in [good for i in ideas if (good := allowed(i, sentences))][:IDEAS]:
                if question in tried:
                    continue
                tried.add(question)
                answers = everywhere(prompts.FOLLOW_UP_CHECK_SYSTEM, f"\n\nThe question comes from s{place + 1}: {sentences[place]}\nThe question: {question}",
                                     _thing(answer=TEXT, answered=YES, takes_for_granted=TEXT, said_in=TEXT, wrong=YES, kind=YES))
                # In a long story one part says it and another may answer it.
                said = [_place(a["said_in"], sentences) is not None for a in answers]
                if sum(said) >= CHECKS and all(a["kind"] and not a["answered"] and not a["wrong"] for a in answers):
                    return place, question
    return None
