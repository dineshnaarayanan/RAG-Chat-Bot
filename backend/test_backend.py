import os
import json
import numpy as np
import database as db
import vector_store as vs
import groq_client as gc

def test_database_and_vector_store():
    print("--- Testing Database & Vector Store ---")
    db.init_db()
    
    # 1. Test inserting paper
    paper_id = "test_paper_hash_12345"
    title = "BERT: Pre-training of Deep Bidirectional Transformers"
    authors = "Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova"
    year = 2018
    journal = "arXiv"
    abstract = "We introduce a new language representation model called BERT."
    
    db.insert_paper(
        paper_id=paper_id,
        title=title,
        authors=authors,
        year=year,
        journal=journal,
        abstract=abstract
    )
    print("Paper inserted successfully.")
    
    # Verify paper insertion
    paper = db.get_paper(paper_id)
    assert paper is not None, "Failed to retrieve paper"
    assert paper["title"] == title, "Title mismatch"
    print("Paper retrieval verified.")
    
    # 2. Test chunking & embeddings
    mock_chunks = [
        {"page": 1, "para_num": 1, "text": "BERT is designed to pre-train deep bidirectional representations from unlabeled text."},
        {"page": 1, "para_num": 2, "text": "The Transformer encoder uses self-attention to compute representations."},
        {"page": 2, "para_num": 1, "text": "We evaluate BERT on GLUE and SQuAD benchmarks, achieving state-of-the-art results."}
    ]
    
    # Generate embeddings and add chunks to DB
    print("Generating embeddings for test chunks...")
    vs.add_paper_chunks_to_db(paper_id, mock_chunks)
    
    # Fetch all chunks
    chunks_in_db = db.get_paper_chunks(paper_id)
    assert len(chunks_in_db) == len(mock_chunks), "Chunks count mismatch"
    print("Chunks saved in database verified.")
    
    # 3. Test similarity search
    query = "How is BERT trained and evaluated?"
    print(f"Searching for similarity with query: '{query}'")
    search_results = vs.search_similarity(query, top_k=2)
    
    assert len(search_results) > 0, "No search results returned"
    print(f"Top 1 match (Similarity: {search_results[0]['similarity']:.4f}):")
    print(f"Page {search_results[0]['page_number']}, Para {search_results[0]['paragraph_number']}: {search_results[0]['text']}")
    
    # Clean up test data
    db.delete_paper(paper_id)
    print("Test paper and chunks deleted successfully.")
    print("Database & Vector Store tests passed!\n")

def test_groq_integration():
    print("--- Testing Groq API Client ---")
    key = os.environ.get("GROQ_API_KEY")
    if not key or key == "your_groq_api_key_here":
        print("Skipping Groq test: GROQ_API_KEY is not configured in the environment.")
        return
        
    print("GROQ_API_KEY is found. Running mock RAG QA generation...")
    retrieved_chunks = [
        {
            "paper_id": "bert_123",
            "title": "BERT: Pre-training of Deep Bidirectional Transformers",
            "page_number": 1,
            "paragraph_number": 2,
            "text": "BERT stands for Bidirectional Encoder Representations from Transformers. It is designed to pre-train deep bidirectional representations from unlabeled text by jointly conditioning on both left and right context."
        }
    ]
    
    res = gc.generate_rag_answer("What does BERT stand for?", retrieved_chunks)
    print("Response Answer:")
    print(res.get("answer"))
    print("\nCitations:")
    print(json.dumps(res.get("citations"), indent=2))
    print("Groq API client tests passed!\n")

if __name__ == "__main__":
    test_database_and_vector_store()
    test_groq_integration()
