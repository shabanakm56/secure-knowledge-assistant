import os

from dotenv import load_dotenv
from fastapi import HTTPException
from google import genai
from google.genai import errors, types

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])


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
        raise HTTPException(502, f"Gemini error {error.code}")
    return str(result.embeddings[0].values)


def embed_document(title: str, text: str) -> str:
    return embed(f"title: {title} | text: {text}")


def embed_question(question: str) -> str:
    return embed(f"task: search result | query: {question}")
