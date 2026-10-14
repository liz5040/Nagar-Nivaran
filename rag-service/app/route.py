import json
import logging
import os
from typing import Any, Dict, List, Optional
from dotenv import load_dotenv

from app.retriever import retrieve, is_confident

load_dotenv()
logger = logging.getLogger("rag_router")

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
DEFAULT_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")


SYSTEM_PROMPT = """You are the official civic jurisdiction and legal routing engine for Nagar-Nivaran (Kerala Municipal and Urban Governance platform).

Your duty is to route civic complaints to the correct governing authority (e.g., Municipality / Municipal Corporation / LSGD, KSEB, Kerala PWD, Kerala Water Authority, or UNKNOWN) based ONLY on the provided legal context clauses.

CRITICAL INSTRUCTIONS:
1. Ground your answer STRICTLY in the provided context clauses. Do not invent or assume jurisdictions.
2. If the context does not explicitly assign jurisdiction for this specific issue or infrastructure (for example, State Highways or National Highways when only Municipal Acts are provided), you MUST return authority "unknown" and needs_review true.
3. If the context indicates local body responsibility (e.g., KSEB orders assigning streetlight operation/switches to local bodies, or Kerala Municipality Act powers), state the exact authority and cite the specific section/clause.
4. Always respond with a strictly valid JSON object matching this schema:
{
  "authority": "string (e.g. 'Municipality / Local Body', 'KSEB', 'Kerala PWD', or 'unknown')",
  "department_type": "string (one of: 'LSGD', 'KSEB', 'PWD', 'KWA', 'OTHER', 'UNKNOWN')",
  "confidence": "string (one of: 'high', 'medium', 'low')",
  "reasoning": "concise explanation citing the rule",
  "action_plan": "what the department or citizen should do",
  "citations": [
    {
      "source_doc": "document title",
      "section_or_clause": "clause/section number",
      "quote": "verbatim text excerpt from context"
    }
  ],
  "needs_review": boolean
}
"""


def _fallback_rule_routing(query: str, hits: List[Dict[str, Any]], confident: bool) -> Dict[str, Any]:
    """Deterministic fallback routing when Groq API key is not configured or offline."""
    if not confident or not hits:
        return {
            "authority": "unknown",
            "department_type": "UNKNOWN",
            "confidence": "low",
            "reasoning": "No authoritative statutory clause found in the local municipal or utility registry matching this issue.",
            "action_plan": "Refer complaint for manual administrative review or verify with state road/utility authority.",
            "citations": [],
            "needs_review": True,
            "engine": "rule-based-fallback"
        }

    top = hits[0]
    meta = top["meta"]
    text = top["text"]
    source = meta.get("source_doc", "")
    section = meta.get("section", "")
    authority_hint = meta.get("authority_hint", "Municipality (local body)")

    # Normalize department type
    dep = "LSGD"
    if "KSEB" in authority_hint and "Local body" not in authority_hint:
        dep = "KSEB"
    elif "PWD" in authority_hint:
        dep = "PWD"

    # Refine for streetlight on-off switch or local body operations
    if "on-off switch" in text.lower() or "local body" in text.lower():
        authority = "Municipality / Local Self Government (Local Body)"
        dep = "LSGD"
    else:
        authority = authority_hint

    citations = [{
        "source_doc": source,
        "section_or_clause": section,
        "quote": text[:260] + ("..." if len(text) > 260 else "")
    }]

    return {
        "authority": authority,
        "department_type": dep,
        "confidence": "high" if top["rerank"] > 1.0 else "medium",
        "reasoning": f"Derived from {source} ({section}): {text[:180]}...",
        "action_plan": f"Forward ticket to {authority} for inspection and resolution under {section}.",
        "citations": citations,
        "needs_review": False,
        "engine": "rule-based-fallback"
    }


def route_complaint(query: str, issue_type: Optional[str] = None, k: int = 5) -> Dict[str, Any]:
    """Main routing function: retrieves context and infers responsible authority."""
    hits = retrieve(query, k=k, issue_type=issue_type)
    confident = is_confident(hits)

    # If retriever rejected or unconfident, immediately flag as unknown / needs_review
    if not confident or not hits:
        return {
            "authority": "unknown",
            "department_type": "UNKNOWN",
            "confidence": "low",
            "reasoning": "Retriever confidence is below threshold; no statutory mandate matches this infrastructure.",
            "action_plan": "Send to central triage for administrative jurisdiction verification.",
            "citations": [],
            "needs_review": True,
            "retrieved_hits_count": len(hits),
            "top_vec_score": hits[0]["vec_score"] if hits else 0.0,
            "top_rerank_score": hits[0]["rerank"] if hits else -99.0
        }

    # If Groq API key is not present, use the deterministic fallback router
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        result = _fallback_rule_routing(query, hits, confident)
        result["retrieved_hits_count"] = len(hits)
        result["top_vec_score"] = hits[0]["vec_score"]
        result["top_rerank_score"] = hits[0]["rerank"]
        return result

    # Prepare context for LLM
    context_blocks = []
    for i, h in enumerate(hits, 1):
        m = h["meta"]
        context_blocks.append(
            f"[Source {i}: {m.get('source_doc')} | Section: {m.get('section')} | Page {m.get('page')}]\n{h['text']}"
        )
    context_str = "\n\n".join(context_blocks)

    user_prompt = f"""CIVIC COMPLAINT QUERY:
"{query}"

CATEGORY FILTER: {issue_type or 'None'}

STATUTORY CONTEXT PASSAGES:
{context_str}

Please route this complaint and return the required JSON response."""

    try:
        from groq import Groq
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model=DEFAULT_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt}
            ],
            response_format={"type": "json_object"},
            temperature=0.0
        )
        content = completion.choices[0].message.content
        parsed = json.loads(content)
        parsed["retrieved_hits_count"] = len(hits)
        parsed["top_vec_score"] = hits[0]["vec_score"]
        parsed["top_rerank_score"] = hits[0]["rerank"]
        parsed["engine"] = f"groq-{DEFAULT_MODEL}"
        return parsed
    except Exception as e:
        logger.warning(f"Groq routing call failed ({e}); using rule-based fallback.")
        fallback = _fallback_rule_routing(query, hits, confident)
        fallback["retrieved_hits_count"] = len(hits)
        fallback["top_vec_score"] = hits[0]["vec_score"]
        fallback["top_rerank_score"] = hits[0]["rerank"]
        fallback["engine_fallback_reason"] = str(e)
        return fallback
