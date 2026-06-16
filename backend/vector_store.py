import numpy as np
from sentence_transformers import SentenceTransformer
from database import get_db_connection, insert_chunks, get_all_chunks

# Initialize the embedding model once
# all-MiniLM-L6-v2 generates 384-dimensional dense vectors
print("Loading local Sentence-Transformer model (all-MiniLM-L6-v2)...")
embed_model = SentenceTransformer('all-MiniLM-L6-v2')
print("Model loaded successfully.")

def get_embedding(text):
    """Generate embedding for a single text string."""
    if not text:
        return np.zeros(384, dtype=np.float32)
    embedding = embed_model.encode(text, convert_to_numpy=True)
    return embedding.astype(np.float32)

def get_embeddings(texts):
    """Generate embeddings for a list of text strings."""
    if not texts:
        return []
    embeddings = embed_model.encode(texts, convert_to_numpy=True)
    return [emb.astype(np.float32) for emb in embeddings]

def add_paper_chunks_to_db(paper_id, parsed_chunks):
    """
    Generate embeddings for parsed chunks and save to database.
    parsed_chunks: list of dicts with keys 'page', 'para_num', 'text'
    """
    texts = [c['text'] for c in parsed_chunks]
    embeddings = get_embeddings(texts)
    
    chunks_to_insert = []
    for i, chunk in enumerate(parsed_chunks):
        chunks_to_insert.append((
            paper_id,
            chunk['page'],
            chunk['para_num'],
            chunk['text'],
            embeddings[i]
        ))
        
    insert_chunks(chunks_to_insert)
    print(f"Stored {len(chunks_to_insert)} chunks for paper {paper_id}")

def search_similarity(query_text, top_k=5, paper_ids=None):
    """
    Search vector database for chunks similar to the query.
    Returns: list of dicts containing chunk data, similarity score, and paper title/authors.
    """
    query_emb = get_embedding(query_text)
    
    # Fetch candidates from DB
    conn = get_db_connection()
    cursor = conn.cursor()
    
    if paper_ids:
        placeholders = ",".join("?" for _ in paper_ids)
        query_sql = f"""
        SELECT c.id, c.paper_id, c.page_number, c.paragraph_number, c.text, c.embedding, p.title, p.authors
        FROM chunks c
        JOIN papers p ON c.paper_id = p.id
        WHERE c.paper_id IN ({placeholders})
        """
        cursor.execute(query_sql, paper_ids)
    else:
        query_sql = """
        SELECT c.id, c.paper_id, c.page_number, c.paragraph_number, c.text, c.embedding, p.title, p.authors
        FROM chunks c
        JOIN papers p ON c.paper_id = p.id
        """
        cursor.execute(query_sql)
        
    rows = cursor.fetchall()
    conn.close()
    
    if not rows:
        return []
        
    # Extract embeddings and metadata
    candidates = []
    embs = []
    for r in rows:
        candidates.append({
            "id": r["id"],
            "paper_id": r["paper_id"],
            "page_number": r["page_number"],
            "paragraph_number": r["paragraph_number"],
            "text": r["text"],
            "title": r["title"],
            "authors": r["authors"]
        })
        embs.append(r["embedding"])
        
    # Convert embeddings list to matrix
    embs_matrix = np.vstack(embs) # Shape: (Num_Candidates, 384)
    
    # Compute Cosine Similarity
    # cosine_sim = dot(A, B) / (norm(A) * norm(B))
    dot_products = np.dot(embs_matrix, query_emb)
    norms_candidates = np.linalg.norm(embs_matrix, axis=1)
    norm_query = np.linalg.norm(query_emb)
    
    # Handle potential divide by zero
    norms_candidates[norms_candidates == 0] = 1e-9
    if norm_query == 0:
        norm_query = 1e-9
        
    similarities = dot_products / (norms_candidates * norm_query)
    
    # Get top_k index list sorted descending
    top_indices = np.argsort(similarities)[::-1][:top_k]
    
    results = []
    for idx in top_indices:
        cand = candidates[idx]
        cand["similarity"] = float(similarities[idx])
        results.append(cand)
        
    return results
