import os
import shutil
import tempfile
import json
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional

import database as db
import pdf_parser as parser
import vector_store as vs
import groq_client as gc

# Initialize FastAPI App
app = FastAPI(title="Research Paper RAG Assistant API")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auto-initialize database on startup
@app.on_event("startup")
def startup_db():
    db.init_db()

# Models for Request/Response
class ChatRequest(BaseModel):
    query: str
    paper_ids: Optional[List[str]] = None
    beginner_friendly: Optional[bool] = False

class CompareRequest(BaseModel):
    paper_ids: List[str]

class LitReviewRequest(BaseModel):
    title: str
    paper_ids: List[str]

# API Endpoints

@app.get("/health")
def health_check():
    return {"status": "healthy", "groq_configured": os.environ.get("GROQ_API_KEY") is not None}

@app.get("/papers")
def list_papers():
    """List all uploaded papers."""
    try:
        return db.get_all_papers()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/{paper_id}")
def get_paper_details(paper_id: str):
    """Get details for a single paper."""
    paper = db.get_paper(paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    return paper

@app.delete("/papers/{paper_id}")
def delete_paper(paper_id: str):
    """Delete a paper and its chunks."""
    paper = db.get_paper(paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    try:
        db.delete_paper(paper_id)
        return {"status": "success", "message": f"Paper '{paper['title']}' deleted successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/papers/upload")
async def upload_paper(file: UploadFile = File(...)):
    """
    Upload a PDF paper. Parses text, creates chunks, generates local embeddings,
    extracts metadata and summaries via Groq API, and saves everything in DB.
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
        
    # Create a temporary file to save the uploaded PDF
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp_file:
        shutil.copyfileobj(file.file, tmp_file)
        tmp_path = tmp_file.name

    try:
        # Calculate file hash to use as unique ID
        paper_id = parser.get_file_hash(tmp_path)
        
        # Check if paper already exists
        existing_paper = db.get_paper(paper_id)
        if existing_paper:
            return {
                "status": "exists",
                "message": f"Paper '{existing_paper['title']}' is already uploaded.",
                "paper_id": paper_id
            }

        # 1. Parse PDF and extract page text / metadata
        paragraphs, extracted_meta = parser.parse_pdf_to_paragraphs(tmp_path)
        if not paragraphs:
            raise HTTPException(status_code=400, detail="Could not extract any text from the PDF.")
            
        chunks = parser.chunk_paragraphs(paragraphs)
        
        # Use filename as title fallback if parser could not extract a good title
        title = extracted_meta.get("title", "Unknown Title")
        if title == "Unknown Title" or len(title.strip()) < 5:
            title = os.path.splitext(file.filename)[0].replace("_", " ").replace("-", " ")
            extracted_meta["title"] = title
            
        # 2. Insert base paper metadata into database first
        db.insert_paper(
            paper_id=paper_id,
            title=extracted_meta.get("title"),
            authors=extracted_meta.get("authors"),
            year=extracted_meta.get("publication_year"),
            journal=extracted_meta.get("journal"),
            abstract=extracted_meta.get("abstract")
        )
        
        # 3. Add chunks and compute local embeddings
        vs.add_paper_chunks_to_db(paper_id, chunks)
        
        # 4. Generate summaries and methodologies via Groq API asynchronously
        # We will retrieve a small sample of chunks (e.g. abstract + introduction + conclusion) to summarize.
        # This reduces token usage while keeping summaries highly accurate.
        sample_texts = []
        # Take abstract if available
        if extracted_meta.get("abstract"):
            sample_texts.append("Abstract:\n" + extracted_meta["abstract"])
            
        # Take first 5 chunks (Introduction)
        intro_chunks = [c['text'] for c in chunks[:5]]
        sample_texts.extend(intro_chunks)
        
        # Take last 3 chunks (Conclusion)
        if len(chunks) > 8:
            conclusion_chunks = [c['text'] for c in chunks[-3:]]
            sample_texts.extend(conclusion_chunks)
            
        summary = gc.generate_paper_summary(extracted_meta.get("title"), sample_texts)
        methodology = gc.extract_methodology(extracted_meta.get("title"), sample_texts)
        
        # Add simple keyword tags to the methodology summary
        # If Groq didn't extract any, we can generate a few tags based on models and datasets
        keywords = list(set(methodology.get("models_used", []) + methodology.get("datasets", [])))
        if not keywords:
            keywords = ["Research Paper", "PDF", "RAG"]
        methodology["keywords"] = keywords[:6]
        
        # 5. Fetch all papers to run the recommender
        all_papers = db.get_all_papers()
        # Filter out the current paper for the recommendations pool
        recommendation_pool = [p for p in all_papers if p['id'] != paper_id]
        
        # Hydrate pool with abstract if available
        for p in recommendation_pool:
            full_details = db.get_paper(p['id'])
            p['abstract'] = full_details.get('abstract') or ""
            
        recommendations = gc.generate_recommendations(
            paper_title=extracted_meta.get("title"),
            abstract=extracted_meta.get("abstract") or " ".join(intro_chunks),
            local_papers_pool=recommendation_pool
        )
        
        # 6. Update paper with rich metadata
        db.update_paper_summary_and_methodology(
            paper_id=paper_id,
            summary=summary,
            methodology=methodology,
            recommendations=recommendations
        )
        
        # Clean up temp file
        os.unlink(tmp_path)
        
        return {
            "status": "success",
            "message": f"Successfully parsed, embedded, and summarized '{title}'.",
            "paper_id": paper_id,
            "title": title
        }
        
    except Exception as e:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        # Clean up database entry if creation failed partially
        try:
            db.delete_paper(paper_id)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")

@app.post("/chat")
def chat_answer(req: ChatRequest):
    """
    RAG chat endpoint. Searches relevant chunks and generates citation-backed answer.
    """
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
        
    try:
        # 1. Similarity Search over chunks (top_k=5)
        retrieved_chunks = vs.search_similarity(req.query, top_k=5, paper_ids=req.paper_ids)
        
        if not retrieved_chunks:
            return {
                "answer": "No relevant text chunks found in the database. Please make sure research papers are uploaded.",
                "citations": []
            }
            
        # 2. Call Groq to generate response
        response = gc.generate_rag_answer(
            query=req.query,
            retrieved_chunks=retrieved_chunks,
            beginner_friendly=req.beginner_friendly
        )
        
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/compare")
def compare_papers(req: CompareRequest):
    """Generate comparative matrix for multiple papers."""
    if len(req.paper_ids) < 2:
        raise HTTPException(status_code=400, detail="Please select at least 2 papers to compare.")
        
    papers_data = []
    for pid in req.paper_ids:
        paper = db.get_paper(pid)
        if not paper:
            raise HTTPException(status_code=404, detail=f"Paper with ID {pid} not found")
        papers_data.append(paper)
        
    try:
        matrix = gc.generate_comparison_matrix(papers_data)
        return matrix
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/{paper_id}/presentation")
def get_paper_presentation(paper_id: str):
    """Get presentation slides for a paper (generates if not cached)."""
    # Check cache
    presentation = db.get_presentation(paper_id)
    if presentation:
        return presentation
        
    # Fetch paper
    paper = db.get_paper(paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
        
    # Generate presentation
    try:
        summary = paper.get("summary") or {}
        methodology = paper.get("methodology") or {}
        
        methodology_summary = summary.get("methodology_summary") or json.dumps(methodology)
        conclusion_summary = summary.get("conclusion_summary") or "Conclusions not summarized."
        
        slides_json = gc.generate_slides(
            paper_title=paper["title"],
            abstract=paper["abstract"] or "",
            methodology_summary=methodology_summary,
            conclusion_summary=conclusion_summary
        )
        
        if "error" in slides_json:
            raise HTTPException(status_code=500, detail=slides_json["error"])
            
        # Save to cache
        db.save_presentation(paper_id, slides_json)
        return {"paper_id": paper_id, "slides_content": slides_json}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/lit-review")
def generate_lit_review(req: LitReviewRequest):
    """Generate a Literature Review synthesis from selected papers."""
    if not req.paper_ids:
        raise HTTPException(status_code=400, detail="Select at least one paper for literature review.")
        
    papers_list = []
    for pid in req.paper_ids:
        paper = db.get_paper(pid)
        if not paper:
            raise HTTPException(status_code=404, detail=f"Paper with ID {pid} not found")
        papers_list.append(paper)
        
    try:
        review_content = gc.generate_lit_review_synthesis(papers_list)
        if "error" in review_content:
            raise HTTPException(status_code=500, detail=review_content["error"])
            
        review_id = db.save_lit_review(
            title=req.title or review_content.get("title", "Literature Review Synthesis"),
            papers_included=req.paper_ids,
            review_content=review_content
        )
        
        return {
            "id": review_id,
            "title": req.title or review_content.get("title", "Literature Review Synthesis"),
            "papers_included": req.paper_ids,
            "review_content": review_content
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/lit-reviews")
def list_lit_reviews():
    """List all saved literature reviews."""
    try:
        return db.get_all_lit_reviews()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/lit-reviews/{review_id}")
def get_lit_review_details(review_id: int):
    """Get details of a single literature review."""
    review = db.get_lit_review(review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Literature review not found")
    return review

@app.get("/dashboard/trends")
def get_dashboard_trends():
    """
    Return statistics and aggregate data for visual charts in the Trends Dashboard:
    - total_papers, total_chunks, total_pages
    - timeline: publication year distribution
    - keywords: frequency counts of keywords extracted from methodology
    """
    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()
        
        # 1. Basic Stats
        cursor.execute("SELECT COUNT(*) FROM papers")
        total_papers = cursor.fetchone()[0]
        
        cursor.execute("SELECT COUNT(*) FROM chunks")
        total_chunks = cursor.fetchone()[0]
        
        cursor.execute("SELECT SUM(page_number) FROM (SELECT MAX(page_number) as page_number FROM chunks GROUP BY paper_id)")
        total_pages = cursor.fetchone()[0] or 0
        
        # 2. Timeline distribution (year vs paper count)
        cursor.execute("SELECT publication_year, COUNT(*) as count FROM papers WHERE publication_year IS NOT NULL GROUP BY publication_year ORDER BY publication_year ASC")
        timeline_rows = cursor.fetchall()
        timeline = [{"year": r["publication_year"], "count": r["count"]} for r in timeline_rows]
        
        # 3. Keywords Frequency
        cursor.execute("SELECT methodology FROM papers WHERE methodology IS NOT NULL")
        methodologies = cursor.fetchall()
        
        keyword_counts = {}
        for row in methodologies:
            meth = json.loads(row["methodology"])
            keywords = meth.get("keywords", []) or meth.get("models_used", [])
            for kw in keywords:
                if len(kw.strip()) > 1:
                    kw_clean = kw.strip().title()
                    keyword_counts[kw_clean] = keyword_counts.get(kw_clean, 0) + 1
                    
        # Sort and take top 10 keywords
        sorted_kws = sorted(keyword_counts.items(), key=lambda x: x[1], reverse=True)[:10]
        keywords_data = [{"keyword": kw, "count": count} for kw, count in sorted_kws]
        
        conn.close()
        
        return {
            "stats": {
                "total_papers": total_papers,
                "total_chunks": total_chunks,
                "total_pages": int(total_pages)
            },
            "timeline": timeline,
            "keywords": keywords_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
