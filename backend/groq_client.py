import os
import json
from groq import Groq
from dotenv import load_dotenv

# Load env variables
load_dotenv()

GROQ_API_KEY = os.environ.get("GROQ_API_KEY")

def get_groq_client():
    """Returns a Groq client if key is configured, otherwise raises ValueError."""
    key = os.environ.get("GROQ_API_KEY")
    if not key or key == "your_groq_api_key_here":
        raise ValueError("GROQ_API_KEY is not configured in the backend/.env file.")
    return Groq(api_key=key)

def generate_rag_answer(query, retrieved_chunks, beginner_friendly=False):
    """
    Generate an answer to the query based on retrieved chunks.
    Injects instructions for citing sources with exact page and paragraph numbers.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {
            "answer": f"Error: {str(e)} Please configure your GROQ_API_KEY to start using the AI assistant.",
            "citations": []
        }
        
    # Format context blocks
    context_str = ""
    for idx, chunk in enumerate(retrieved_chunks):
        context_str += f"--- CONTEXT BLOCK {idx+1} ---\n"
        context_str += f"Paper ID: {chunk['paper_id']}\n"
        context_str += f"Title: {chunk['title']}\n"
        context_str += f"Page: {chunk['page_number']}, Paragraph: {chunk['paragraph_number']}\n"
        context_str += f"Text: {chunk['text']}\n\n"
        
    system_prompt = (
        "You are an expert AI Research Assistant. Your job is to answer user queries using ONLY the provided research paper contexts.\n"
        "Crucial Rules:\n"
        "1. Every statement in your answer that is derived from a context block must cite its source. Use inline citations like [1] referring to the index of the context block.\n"
        "2. If the context does not contain the answer, say honestly that you cannot find it in the uploaded documents. Do not hallucinate or use external knowledge.\n"
        "3. Provide clear, academic explanations.\n"
    )
    
    if beginner_friendly:
        system_prompt += (
            "4. The user has enabled 'Beginner-Friendly Mode'. Explain complex terms, models, and mathematical architectures in simple, intuitive, and analogies-driven language, suitable for high school or early undergraduate students, without losing technical correctness."
        )
    else:
        system_prompt += (
            "4. Provide a professional, detailed, and rigorous academic explanation."
        )
        
    user_prompt = f"Query: {query}\n\nRetrieved Contexts:\n{context_str}\n\nAnswer:"
    
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.2,
        )
        answer = completion.choices[0].message.content
        
        # Build citation references based on retrieved chunks used in the context
        citations = []
        for idx, chunk in enumerate(retrieved_chunks):
            citations.append({
                "index": idx + 1,
                "title": chunk["title"],
                "paper_id": chunk["paper_id"],
                "page": chunk["page_number"],
                "paragraph": chunk["paragraph_number"],
                "snippet": chunk["text"][:150] + "..."
            })
            
        return {
            "answer": answer,
            "citations": citations
        }
    except Exception as e:
        return {
            "answer": f"Error communicating with Groq API: {str(e)}",
            "citations": []
        }

def generate_paper_summary(paper_title, text_samples):
    """
    Generate structured summaries for a paper:
    Abstract, Methodology, Results, Conclusion, and a One-page Executive Summary.
    Uses JSON mode.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {
            "abstract_summary": str(e),
            "methodology_summary": "",
            "results_summary": "",
            "conclusion_summary": "",
            "one_page_executive_summary": ""
        }
        
    system_prompt = (
        "You are an AI research analyst. Analyze the provided research paper content samples and generate a structured summary in JSON.\n"
        "The JSON object must contain these exact keys:\n"
        "1. 'abstract_summary': A concise summary of the core problem and findings.\n"
        "2. 'methodology_summary': A summary of the approach, models, techniques, and experiments.\n"
        "3. 'results_summary': A summary of the key quantitative and qualitative results, metrics, and comparisons.\n"
        "4. 'conclusion_summary': A summary of the limitations, future work, and final conclusions.\n"
        "5. 'one_page_executive_summary': A complete, high-level overview synthesizing all sections for a busy executive.\n\n"
        "Return ONLY the raw JSON object. Do not include markdown code block syntax."
    )
    
    combined_text = "\n".join(text_samples)
    user_prompt = f"Paper Title: {paper_title}\n\nPaper Content Samples:\n{combined_text[:12000]}"
    
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.2,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {
            "abstract_summary": f"Failed to generate summary: {str(e)}",
            "methodology_summary": "",
            "results_summary": "",
            "conclusion_summary": "",
            "one_page_executive_summary": ""
        }

def extract_methodology(paper_title, text_samples):
    """
    Extract structured methodology details from the paper.
    Fields: models_used, datasets, training_process, evaluation_metrics, hyperparameters.
    Uses JSON mode.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {
            "models_used": [str(e)],
            "datasets": [],
            "training_process": "",
            "evaluation_metrics": [],
            "hyperparameters": {}
        }
        
    system_prompt = (
        "You are an AI research assistant. Extract technical methodology details from the provided research paper content in JSON format.\n"
        "The JSON object must contain these exact keys:\n"
        "- 'models_used': A list of string names/descriptions of architectures or models used (e.g. ['Transformer', 'BERT']).\n"
        "- 'datasets': A list of string names of datasets used for training or evaluation.\n"
        "- 'training_process': A detailed text explanation of how the model was trained (optimizers, steps, etc.).\n"
        "- 'evaluation_metrics': A list of string metrics used (e.g. ['Accuracy', 'F1-Score', 'BLEU']).\n"
        "- 'hyperparameters': A dictionary of key-value pairs showing key parameters extracted (e.g. {'learning_rate': '1e-4', 'batch_size': '256'}).\n\n"
        "Return ONLY the raw JSON object. Do not include markdown code block syntax."
    )
    
    combined_text = "\n".join(text_samples)
    user_prompt = f"Paper Title: {paper_title}\n\nPaper Content:\n{combined_text[:12000]}"
    
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.2,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {
            "models_used": [f"Failed to extract methodology: {str(e)}"],
            "datasets": [],
            "training_process": "",
            "evaluation_metrics": [],
            "hyperparameters": {}
        }

def generate_comparison_matrix(papers_data):
    """
    Generate a comparative table for multiple papers.
    papers_data: list of dicts containing paper titles, abstracts, summaries, methodologies.
    Returns: JSON list of features and comparison values.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {"error": str(e)}
        
    system_prompt = (
        "You are an AI research assistant. Compare the provided research papers and output a structured comparison table in JSON format.\n"
        "The output must be a JSON object containing a 'headers' list (the paper titles/IDs) and a 'rows' list.\n"
        "Each row should represent a specific comparative dimension (e.g. 'Core Contribution', 'Architecture', 'Datasets', 'Training Efficiency', 'Key Performance Metrics', 'Primary Limitations').\n"
        "Format of the JSON object:\n"
        "{\n"
        "  \"headers\": [\"Metric/Feature\", \"Paper A Title\", \"Paper B Title\", ...],\n"
        "  \"rows\": [\n"
        "    {\n"
        "      \"feature\": \"Architecture\",\n"
        "      \"values\": [\"Value for Paper A\", \"Value for Paper B\", ...]\n"
        "    },\n"
        "    ...\n"
        "  ]\n"
        "}\n"
        "Ensure the features represent clear academic metrics. Return ONLY the raw JSON object."
    )
    
    # Format papers details
    papers_input = ""
    for idx, paper in enumerate(papers_data):
        papers_input += f"Paper {idx+1}: {paper['title']}\n"
        papers_input += f"Abstract: {paper['abstract']}\n"
        if paper['methodology']:
            papers_input += f"Methodology: {json.dumps(paper['methodology'])}\n"
        papers_input += "\n"
        
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Papers to compare:\n{papers_input}"}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.2,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {"error": f"Failed to generate comparison matrix: {str(e)}"}

def generate_slides(paper_title, abstract, methodology_summary, conclusion_summary):
    """
    Generate slide deck content for a paper.
    Returns list of slides with title, bullets, and speaker notes.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {"error": str(e)}
        
    system_prompt = (
        "You are an AI presenter assistant. Convert the provided research paper details into a structured slide presentation.\n"
        "Output a JSON object containing a 'slides' key, which is a list of slide objects.\n"
        "Each slide object must have:\n"
        "1. 'title': Title of the slide\n"
        "2. 'bullets': A list of 3-5 concise bullet points (short, high-impact statements)\n"
        "3. 'speaker_notes': A paragraph of detailed speaking notes for the presenter\n\n"
        "Generate a deck of exactly 6 slides structured as:\n"
        "Slide 1: Title & Overview\n"
        "Slide 2: Core Problem & Background\n"
        "Slide 3: Proposed Methodology & Architecture\n"
        "Slide 4: Key Experiments & Datasets\n"
        "Slide 5: Results & Comparison\n"
        "Slide 6: Conclusion, Limitations & Future Directions\n\n"
        "Return ONLY the raw JSON object."
    )
    
    user_prompt = (
        f"Paper Title: {paper_title}\n\n"
        f"Abstract: {abstract}\n\n"
        f"Methodology Summary: {methodology_summary}\n\n"
        f"Conclusion: {conclusion_summary}"
    )
    
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.3,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {"error": f"Failed to generate slides: {str(e)}"}

def generate_lit_review_synthesis(papers_list):
    """
    Synthesize a literature review from multiple papers.
    Returns: JSON with keys: research_gaps, existing_approaches, comparative_analysis, future_directions.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        return {"error": str(e)}
        
    system_prompt = (
        "You are an academic scholar. Write a detailed literature review synthesis from the abstracts and details of the provided papers.\n"
        "You must return a JSON object with these exact keys:\n"
        "1. 'title': A fitting academic title for this literature review.\n"
        "2. 'existing_approaches': A detailed analysis (2-3 paragraphs) of current paradigms, models, and frameworks described in the papers.\n"
        "3. 'comparative_analysis': A synthesis (2-3 paragraphs) contrasting how these different approaches solve the problems (performance trade-offs, architectures).\n"
        "4. 'research_gaps': A breakdown (bullet points) of what is currently missing, unexplored, or unaddressed based on the papers.\n"
        "5. 'future_directions': A summary (2-3 paragraphs) of promising next steps, future architectures, and unsolved domains.\n\n"
        "Return ONLY the raw JSON object."
    )
    
    papers_input = ""
    for idx, paper in enumerate(papers_list):
        papers_input += f"Paper {idx+1}: {paper['title']} ({paper['publication_year'] or 'Unknown Year'})\n"
        papers_input += f"Authors: {paper['authors'] or 'Unknown Authors'}\n"
        papers_input += f"Abstract: {paper['abstract']}\n\n"
        
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Papers list to synthesize:\n{papers_input[:15000]}"}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.3,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {"error": f"Failed to generate literature review: {str(e)}"}

def generate_recommendations(paper_title, abstract, local_papers_pool):
    """
    Recommend related papers from the local database, and provide a list of recommended external papers to search.
    """
    try:
        client = get_groq_client()
    except ValueError as e:
        # Fallback recommendations
        return {
            "local_recommendations": [],
            "external_recommendations": [
                {"title": "Attention Is All You Need", "reason": "Fundamental architecture paper for Transformer models."},
                {"title": "BERT: Pre-training of Deep Bidirectional Transformers", "reason": "Key paper on bidirectional language representation learning."}
            ]
        }
        
    system_prompt = (
        "You are an academic advisor. Recommend relevant research papers to a researcher based on their current paper.\n"
        "You must return a JSON object with these exact keys:\n"
        "- 'local_recommendations': A list of integers (representing IDs from the local pool) of the most relevant papers in the pool. If none match well, return an empty list.\n"
        "- 'external_recommendations': A list of 3-4 landmark or highly-cited external papers that are directly related, each with 'title', 'authors' and 'reason' (explaining why they should read it).\n\n"
        "Return ONLY the raw JSON object."
    )
    
    local_pool_str = ""
    for paper in local_papers_pool:
        # We pass paper ID as string/int, title, and abstract snippet
        local_pool_str += f"- ID: {paper['id']}\n  Title: {paper['title']}\n  Abstract: {paper['abstract'][:300]}...\n\n"
        
    user_prompt = (
        f"User's Current Paper:\n"
        f"Title: {paper_title}\n"
        f"Abstract: {abstract}\n\n"
        f"Available Local Papers Pool to recommend from:\n{local_pool_str}\n\n"
        f"Please recommend relevant local and landmark external papers:"
    )
    
    try:
        completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.3,
        )
        res_text = completion.choices[0].message.content
        return json.loads(res_text)
    except Exception as e:
        return {
            "local_recommendations": [],
            "external_recommendations": [
                {"title": "Failed to run recommender: " + str(e), "authors": "", "reason": ""}
            ]
        }
