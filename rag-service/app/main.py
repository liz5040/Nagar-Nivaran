import os
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.retriever import retrieve, is_confident, _state
from app.route import route_complaint

app = FastAPI(
    title="Nagar-Nivaran Legal RAG & Routing Service",
    description="Statutory jurisdiction and complaint routing engine for Kerala municipal governance.",
    version="1.0.0"
)

# Enable CORS for frontend and API gateways
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Pydantic Schemas ----------
class RouteRequest(BaseModel):
    query: str = Field(..., description="The citizen complaint or question text", example="who operates the streetlight on-off switch")
    issue_type: Optional[str] = Field(None, description="Optional topic filter: streetlight | road | garbage | water", example="streetlight")
    k: Optional[int] = Field(5, description="Number of candidate statutory passages to consider", ge=1, le=20)


class Citation(BaseModel):
    source_doc: Optional[str] = None
    section_or_clause: Optional[str] = None
    quote: Optional[str] = None


class RouteResponse(BaseModel):
    authority: str = Field(..., description="Responsible public authority or 'unknown'")
    department_type: str = Field(..., description="LSGD | KSEB | PWD | KWA | OTHER | UNKNOWN")
    confidence: str = Field(..., description="high | medium | low")
    reasoning: Optional[str] = None
    action_plan: Optional[str] = None
    citations: List[Citation] = []
    needs_review: bool = Field(..., description="Flag indicating if manual administrative review is needed")
    retrieved_hits_count: Optional[int] = None
    top_vec_score: Optional[float] = None
    top_rerank_score: Optional[float] = None
    engine: Optional[str] = None


class RetrieveRequest(BaseModel):
    query: str = Field(..., description="Query for statutory retrieval", example="duties of the municipality regarding roads")
    issue_type: Optional[str] = Field(None, description="Optional topic filter")
    k: Optional[int] = Field(5, ge=1, le=25)


class RetrievedChunk(BaseModel):
    id: str
    text: str
    meta: Dict[str, Any]
    vec_score: float
    rerank: float


class RetrieveResponse(BaseModel):
    query: str
    confident: bool
    total_hits: int
    hits: List[RetrievedChunk]


# ---------- Endpoints ----------
@app.get("/")
def root():
    return {
        "service": "Nagar-Nivaran RAG Service",
        "status": "online",
        "docs_url": "/docs",
        "groq_enabled": bool(os.getenv("GROQ_API_KEY"))
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "chroma_db_loaded": bool(_state.get("col")),
        "groq_api_key_set": bool(os.getenv("GROQ_API_KEY"))
    }


@app.post("/route", response_model=RouteResponse)
def route_endpoint(req: RouteRequest):
    """
    Primary endpoint: Routes a citizen grievance to the responsible department with statutory citations.
    """
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    try:
        result = route_complaint(query=req.query, issue_type=req.issue_type, k=req.k)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Routing error: {str(e)}")


@app.post("/retrieve", response_model=RetrieveResponse)
def retrieve_endpoint(req: RetrieveRequest):
    """
    Inspection endpoint: Returns raw reranked candidate chunks with relevance scores.
    """
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    hits = retrieve(query=req.query, k=req.k, issue_type=req.issue_type)
    return {
        "query": req.query,
        "confident": is_confident(hits),
        "total_hits": len(hits),
        "hits": hits
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
