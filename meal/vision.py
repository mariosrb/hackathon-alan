"""Claude calls: read a meal photo, and turn a spoken correction into list changes.

Two ways to reach Claude, picked with MEAL_LLM:
- "agent_sdk" (default): Claude Agent SDK, which runs the local Claude Code CLI with its own
  login. No API key needed: good for the hackathon demo on a laptop.
- "api": Anthropic API with ANTHROPIC_API_KEY, for a deployed server.
"""
import asyncio
import base64
import io
import json
import os
import tempfile

import anthropic
from anthropic.lib._parse._transform import to_json_output_format
from PIL import Image, ImageOps, UnidentifiedImageError

from .lang import Bilingual
from .models import PhotoReading, VoiceEdit

BACKEND = os.getenv("MEAL_LLM", "agent_sdk")
MODEL = os.getenv("MEAL_MODEL", "claude-opus-5-5")
PHOTO_EFFORT = os.getenv("MEAL_PHOTO_EFFORT", "medium")
VOICE_EFFORT = os.getenv("MEAL_VOICE_EFFORT", "low")
MAX_SIDE = 1568  # larger images are downscaled by the API anyway

PHOTO_SYSTEM = """You are the vision step of Mo, a meal assistant in a French app for people with diabetes. From one photo of a meal, list what the person is about to eat so the app can count carbohydrates. The person checks and corrects your list on the next screen, so be precise, and never invent an item you cannot see.

For each distinct food component:
- name: short French name, as a person would say it, with the state when it changes the carbs ("Penne cuites", "Sauce bolognaise", "Parmesan râpé", "Baguette"). Capital first letter only.
- name_en: the same name in natural English ("Cooked penne", "Bolognese sauce", "Grated Parmesan", "Baguette"). Capital first letter only.
- tag_label: one or two French words to label it on the photo ("Penne", "Bolognaise").
- tag_label_en: the same label in English ("Penne", "Bolognese").
- ciqual_query: the closest food name in the French CIQUAL table, written in its style, for example "Pâtes sèches, cuites", "Riz blanc, cuit", "Pain, baguette, courante", "Sauce bolognaise", "Pomme de terre, bouillie/cuite à l'eau", "Frites de pommes de terre", "Jus d'orange, pur jus", "Cola, sucré", "Yaourt nature".
- grams: weight as served (cooked weight), your best estimate. grams_low and grams_high: a range you are 80 % sure contains the true weight.
- carbs_per_100g: available carbohydrates per 100 g of this item as served, fiber excluded, as on European food labels.
- x, y: a point on the item, in percent of the image width and height, from the top-left corner. Pick the middle of the largest visible area of that item, so a label placed there sits on the food and not on the table.
- confidence: "haute" if you clearly see and recognize it, "moyenne" if its identity or amount is uncertain, "faible" if you are guessing.

Estimating weights:
- Use scale cues: a dinner plate is 26-27 cm wide, a soup plate 22-23 cm, a fork about 19 cm, a glass 20-25 cl, a can 33 cl.
- Think in volume first, then convert: loosely piled cooked pasta is about 0.6 g per cm3, cooked rice 0.8, sauces 1.0.
- A usual French adult serving of cooked pasta is 200-250 g; a piece of baguette is about 40 g (a sixth of a 250 g baguette).

Granularity:
- Split components whose carbs differ (pasta, sauce, cheese). Fold garnish and herbs into their dish. At most 8 items.
- Include visible drinks, bread, sauces and desserts: they matter for carbs.
- One item for a mixed dish you cannot separate (lasagna, pizza, a sandwich).

dish_name: a short French name for the whole meal ("Penne bolognaise"). dish_name_en: the same in English ("Penne bolognese").
is_meal: false when the photo shows no food or drink; items is then empty.
Hidden food: when the meal is there but its content cannot be seen (closed box or lid, wrapped sandwich, opaque bag), do not guess the content from a brand or a label. Return is_meal true and an empty items list: the app then asks the person to say what is inside.
Never talk about insulin doses."""

VOICE_SYSTEM = """You are Mo, a meal assistant in a French app for people with diabetes. The person has a list of foods detected on their meal photo and now speaks to correct it. The transcript comes from speech recognition and may contain recognition errors. Turn it into changes to the list.

Changes:
- add: a food that is missing. Fill new_item with the same rules as the photo list: short French name, name_en (English), tag_label, tag_label_en (English), ciqual_query in the style of the French CIQUAL table ("Pâtes sèches, cuites", "Jus d'orange, pur jus", "Pain, baguette, courante"), weight as served in grams with an 80 % range, available carbohydrates per 100 g.
- set_grams: the person gives an amount for an item already in the list (item_id, grams). Convert household amounts: a plate of cooked pasta is about 250 g, "la moitié" is half the current amount, a glass is about 200 g, a can 330 g, a slice of bread about 25 g, a spoon of sugar about 5 g.
- remove: an item the person did not eat (item_id).
- replace: the photo got an item wrong ("c'était du riz, pas des pâtes"): item_id plus new_item.
Leave the items the person does not mention unchanged. If the transcript is not about this meal or you cannot understand it, set understood to false and send no changes.
reply: one short, warm French sentence using "tu" that says what you changed, for example "C'est noté, j'ajoute un verre de jus d'orange." reply_en: the same sentence in natural English, for example "Got it, I'm adding a glass of orange juice." No insulin advice."""


class NotAnImage(Bilingual, ValueError):
    pass


class MealAIError(Bilingual, RuntimeError):
    pass


_client: anthropic.Anthropic | None = None


def client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(timeout=90.0)
    return _client


def prepare_image(raw: bytes) -> tuple[str, int, int]:
    """Upright (phone EXIF rotation applied), RGB, at most 1568 px, JPEG in base64.

    The tag coordinates are relative to this upright image; browsers also display photos
    upright, so the percentages line up with what the app shows."""
    try:
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img).convert("RGB")
    except (UnidentifiedImageError, OSError) as e:
        raise NotAnImage("La photo n'a pas pu être lue (formats acceptés : JPEG, PNG, WebP).",
                         "The photo could not be read (accepted formats: JPEG, PNG, WebP).") from e
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=88)
    return base64.standard_b64encode(buf.getvalue()).decode(), img.width, img.height


def _ask(system: str, content: list, schema, effort: str):
    if BACKEND == "agent_sdk":
        return asyncio.run(_ask_agent_sdk(system, content, schema, effort))
    return _ask_api(system, content, schema, effort)


async def _ask_agent_sdk(system: str, content: list, schema, effort: str):
    """One isolated turn: no tools, no MCP servers, no user settings, nothing saved to disk."""
    from claude_agent_sdk import ClaudeAgentOptions, ClaudeSDKError, ResultMessage, query

    async def prompt():
        yield {"type": "user", "message": {"role": "user", "content": content}, "parent_tool_use_id": None}

    options = ClaudeAgentOptions(
        system_prompt=system,
        model=MODEL,
        effort=effort,
        tools=[],
        setting_sources=[],
        mcp_servers={},
        strict_mcp_config=True,
        max_turns=3,
        output_format=to_json_output_format(schema),
        cwd=tempfile.gettempdir(),
        extra_args={"no-session-persistence": None},
    )
    result = None
    try:
        # Read the stream to the end: leaving the generator early breaks its cleanup
        async for message in query(prompt=prompt(), options=options):
            if isinstance(message, ResultMessage):
                result = message
    except ClaudeSDKError as e:
        raise MealAIError("Claude Code n'a pas répondu. Vérifie que tu es connecté (commande `claude`).",
                          "Claude Code did not answer. Check that you are logged in (`claude` command).") from e
    if result is None:
        raise MealAIError("Mo n'a pas reçu de réponse.", "Mo did not get an answer.")
    if result.is_error or result.structured_output is None:
        detail = "; ".join(result.errors or []) or result.subtype
        raise MealAIError(f"Mo n'a pas pu analyser cette demande ({detail}).", f"Mo could not analyse this request ({detail}).")
    return schema.model_validate(result.structured_output)


def _ask_api(system: str, content: list, schema, effort: str):
    try:
        response = client().beta.messages.parse(
            model=MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={"effort": effort},
            system=system,
            messages=[{"role": "user", "content": content}],
            output_format=schema,
        )
    except anthropic.APIConnectionError as e:
        raise MealAIError("Mo n'arrive pas à joindre le service d'analyse. Vérifie la connexion.",
                          "Mo cannot reach the analysis service. Check your connection.") from e
    except anthropic.RateLimitError as e:
        raise MealAIError("Trop de demandes en même temps. Réessaie dans quelques secondes.",
                          "Too many requests at once. Try again in a few seconds.") from e
    except anthropic.APIStatusError as e:
        raise MealAIError(f"Le service d'analyse a répondu une erreur ({e.status_code}).",
                          f"The analysis service returned an error ({e.status_code}).") from e
    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise MealAIError("Mo n'a pas pu analyser cette demande.", "Mo could not analyse this request.")
    return response.parsed_output


def read_photo(raw: bytes) -> tuple[PhotoReading, int, int]:
    data, width, height = prepare_image(raw)
    content = [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}},
        {"type": "text", "text": f"Photo du repas ({width} × {height} px). Liste ce que tu vois."},
    ]
    return _ask(PHOTO_SYSTEM, content, PhotoReading, PHOTO_EFFORT), width, height


def read_voice(current_items: list[dict], transcript: str) -> VoiceEdit:
    text = (
        "Liste actuelle du repas :\n"
        + json.dumps(current_items, ensure_ascii=False, indent=1)
        + f"\n\nCe que la personne a dit :\n« {transcript} »"
    )
    return _ask(VOICE_SYSTEM, [{"type": "text", "text": text}], VoiceEdit, VOICE_EFFORT)
