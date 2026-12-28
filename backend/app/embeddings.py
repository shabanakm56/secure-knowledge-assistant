import os

from dotenv import load_dotenv
from fastapi import HTTPException
from google import genai
from google.genai import errors, types

load_dotenv()

# When Google is busy (error 503), wait a moment and try again, up to 4 tries.
retry = types.HttpRetryOptions(
    attempts=4, initial_delay=2, max_delay=10, http_status_codes=[503]
)
client = genai.Client(
    api_key=os.environ["GEMINI_API_KEY"],
    http_options=types.HttpOptions(retry_options=retry),
)


def embed(text: str) -> str:
    try:
        result = client.models.embed_content(
            model="gemini-embedding-2",
            contents=text,
            config=types.EmbedContentConfig(output_dimensionality=768),
        )
    except errors.APIError as error:
        if error.code == 429:
            raise HTTPException(429, "Gemini limit reached, try again later")
        if error.code == 503:
            raise HTTPException(503, "The AI service is busy, try again in a minute")
        raise HTTPException(502, f"Gemini error {error.code}")
    return str(result.embeddings[0].values)


def embed_document(title: str, text: str) -> str:
    return embed(f"title: {title} | text: {text}")


def embed_question(question: str) -> str:
    return embed(f"task: search result | query: {question}")
