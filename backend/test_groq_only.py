import os
import groq_client as gc

print("Testing Groq API key viability...")
key = os.environ.get("GROQ_API_KEY")
print("Key exists in env:", key is not None and key != "")
print("Key value preview:", key[:10] + "..." if key else "None")

retrieved_chunks = [
    {
        "paper_id": "bert_123",
        "title": "BERT: Pre-training of Deep Bidirectional Transformers",
        "page_number": 1,
        "paragraph_number": 2,
        "text": "BERT is designed to pre-train deep bidirectional representations from unlabeled text."
    }
]

res = gc.generate_rag_answer("What is BERT designed for?", retrieved_chunks)
print("\nResponse:")
print(res.get("answer"))
