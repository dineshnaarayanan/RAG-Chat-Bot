import sqlite3
import json
import io
import os
import numpy as np
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "research_assistant.db")

def adapt_array(arr):
    """Convert numpy array to binary BLOB for SQLite."""
    out = io.BytesIO()
    np.save(out, arr)
    out.seek(0)
    return out.read()

def convert_array(text):
    """Convert SQLite binary BLOB back to numpy array."""
    out = io.BytesIO(text)
    out.seek(0)
    return np.load(out)

# Register SQLite adapters for numpy arrays
sqlite3.register_adapter(np.ndarray, adapt_array)
sqlite3.register_converter("array", convert_array)

def get_db_connection():
    """Return a connection to the SQLite database with array type detection."""
    conn = sqlite3.connect(DB_PATH, detect_types=sqlite3.PARSE_DECLTYPES)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database tables."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Enable foreign keys
    cursor.execute("PRAGMA foreign_keys = ON;")
    
    # 1. Papers Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS papers (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        authors TEXT,
        publication_year INTEGER,
        journal TEXT,
        abstract TEXT,
        upload_date TEXT NOT NULL,
        summary TEXT, -- JSON string for different summaries
        methodology TEXT, -- JSON string of extracted methodology components
        recommendations TEXT -- JSON string of recommended papers
    );
    """)
    
    # 2. Chunks Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        paper_id TEXT NOT NULL,
        page_number INTEGER NOT NULL,
        paragraph_number INTEGER NOT NULL,
        text TEXT NOT NULL,
        embedding array NOT NULL, -- BLOB array type
        FOREIGN KEY (paper_id) REFERENCES papers (id) ON DELETE CASCADE
    );
    """)
    
    # Create indexes for fast searching
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_chunks_paper_id ON chunks (paper_id);")
    
    # 3. Presentations Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS presentations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        paper_id TEXT UNIQUE NOT NULL,
        slides_content TEXT NOT NULL, -- JSON string
        FOREIGN KEY (paper_id) REFERENCES papers (id) ON DELETE CASCADE
    );
    """)
    
    # 4. Literature Reviews Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS lit_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        papers_included TEXT NOT NULL, -- JSON list of paper IDs
        review_content TEXT NOT NULL -- JSON string
    );
    """)
    
    conn.commit()
    conn.close()

# Helper CRUD functions
def insert_paper(paper_id, title, authors, year, journal, abstract, summary=None, methodology=None, recommendations=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    upload_date = datetime.utcnow().isoformat()
    cursor.execute("""
    INSERT OR REPLACE INTO papers (id, title, authors, publication_year, journal, abstract, upload_date, summary, methodology, recommendations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        paper_id, 
        title, 
        authors, 
        year, 
        journal, 
        abstract, 
        upload_date,
        json.dumps(summary) if summary else None,
        json.dumps(methodology) if methodology else None,
        json.dumps(recommendations) if recommendations else None
    ))
    conn.commit()
    conn.close()

def update_paper_summary_and_methodology(paper_id, summary=None, methodology=None, recommendations=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if summary:
        cursor.execute("UPDATE papers SET summary = ? WHERE id = ?", (json.dumps(summary), paper_id))
    if methodology:
        cursor.execute("UPDATE papers SET methodology = ? WHERE id = ?", (json.dumps(methodology), paper_id))
    if recommendations:
        cursor.execute("UPDATE papers SET recommendations = ? WHERE id = ?", (json.dumps(recommendations), paper_id))
    conn.commit()
    conn.close()

def insert_chunks(chunks_list):
    """
    chunks_list: list of tuples (paper_id, page_number, paragraph_number, text, embedding)
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.executemany("""
    INSERT INTO chunks (paper_id, page_number, paragraph_number, text, embedding)
    VALUES (?, ?, ?, ?, ?)
    """, chunks_list)
    conn.commit()
    conn.close()

def get_paper(paper_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM papers WHERE id = ?", (paper_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        paper = dict(row)
        paper["summary"] = json.loads(paper["summary"]) if paper["summary"] else None
        paper["methodology"] = json.loads(paper["methodology"]) if paper["methodology"] else None
        paper["recommendations"] = json.loads(paper["recommendations"]) if paper["recommendations"] else None
        return paper
    return None

def get_all_papers():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, authors, publication_year, journal, upload_date FROM papers ORDER BY upload_date DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def delete_paper(paper_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    # Chunks are cascade deleted
    cursor.execute("DELETE FROM papers WHERE id = ?", (paper_id,))
    conn.commit()
    conn.close()

def get_paper_chunks(paper_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, page_number, paragraph_number, text, embedding FROM chunks WHERE paper_id = ?", (paper_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def get_all_chunks(paper_ids=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if paper_ids:
        placeholders = ",".join("?" for _ in paper_ids)
        cursor.execute(f"SELECT id, paper_id, page_number, paragraph_number, text, embedding FROM chunks WHERE paper_id IN ({placeholders})", paper_ids)
    else:
        cursor.execute("SELECT id, paper_id, page_number, paragraph_number, text, embedding FROM chunks")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def save_presentation(paper_id, slides_content):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT OR REPLACE INTO presentations (paper_id, slides_content)
    VALUES (?, ?)
    """, (paper_id, json.dumps(slides_content)))
    conn.commit()
    conn.close()

def get_presentation(paper_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM presentations WHERE paper_id = ?", (paper_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        res = dict(row)
        res["slides_content"] = json.loads(res["slides_content"])
        return res
    return None

def save_lit_review(title, papers_included, review_content):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO lit_reviews (title, papers_included, review_content)
    VALUES (?, ?, ?)
    """, (title, json.dumps(papers_included), json.dumps(review_content)))
    review_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return review_id

def get_all_lit_reviews():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, papers_included FROM lit_reviews ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()
    return [{"id": r["id"], "title": r["title"], "papers_included": json.loads(r["papers_included"])} for r in rows]

def get_lit_review(review_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM lit_reviews WHERE id = ?", (review_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        res = dict(row)
        res["papers_included"] = json.loads(res["papers_included"])
        res["review_content"] = json.loads(res["review_content"])
        return res
    return None

# Auto-initialize the DB
if __name__ == "__main__":
    init_db()
    print("Database initialized successfully at:", DB_PATH)
