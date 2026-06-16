import re
import hashlib
from pypdf import PdfReader

def clean_text(text):
    """Clean extra spaces and line breaks while keeping paragraphs intact."""
    if not text:
        return ""
    # Normalize unicode characters
    text = text.replace('\xa0', ' ')
    # Split text by double newlines or similar paragraph indicators
    # We first replace multiple newlines with a special placeholder
    # then replace single newlines with spaces, then recover paragraphs.
    text = re.sub(r'\r\n', '\n', text)
    # Some PDFs use multiple spaces, replace them
    text = re.sub(r'[ \t]+', ' ', text)
    return text

def parse_pdf_to_paragraphs(file_path):
    """
    Parses a PDF file and returns a list of dictionaries, where each dict is a paragraph.
    dict structure: {
        'page': int (1-based),
        'para_num': int (1-based),
        'text': str
    }
    Also returns paper metadata: title, authors, year, journal (extracted from first page or properties).
    """
    reader = PdfReader(file_path)
    num_pages = len(reader.pages)
    
    paragraphs = []
    
    for page_idx in range(num_pages):
        page_num = page_idx + 1
        page = reader.pages[page_idx]
        raw_text = page.extract_text()
        
        if not raw_text:
            continue
            
        cleaned_raw = clean_text(raw_text)
        
        # Split into paragraphs by double newlines or standard line wrap detection
        # Scientific papers typically have line breaks that we want to merge,
        # but double newlines \n\n separate paragraphs.
        raw_paras = cleaned_raw.split('\n\n')
        
        para_idx = 1
        current_short_text = ""
        
        for raw_para in raw_paras:
            # Clean single line breaks within the paragraph
            para_text = raw_para.replace('\n', ' ').strip()
            # Remove multiple spaces
            para_text = re.sub(r'\s+', ' ', para_text)
            
            if not para_text:
                continue
                
            # If the paragraph is very short (e.g. section title, page header, formulas),
            # we accumulate it with the next paragraph to form a cohesive context block.
            if len(para_text) < 150:
                current_short_text += para_text + "\n"
                continue
            
            if current_short_text:
                para_text = current_short_text + para_text
                current_short_text = ""
                
            # If a paragraph is extremely long, we will split it later in the chunking step.
            paragraphs.append({
                'page': page_num,
                'para_num': para_idx,
                'text': para_text
            })
            para_idx += 1
            
        # Flush any remaining short text at the end of the page
        if current_short_text.strip():
            paragraphs.append({
                'page': page_num,
                'para_num': para_idx,
                'text': current_short_text.strip()
            })
            
    # Try to extract paper metadata from PDF details or first page
    metadata = {
        "title": "Unknown Title",
        "authors": "Unknown Authors",
        "publication_year": None,
        "journal": "Unknown Journal",
        "abstract": ""
    }
    
    # Try reading PDF document information
    try:
        info = reader.metadata
        if info:
            if info.title:
                metadata["title"] = info.title
            if info.author:
                metadata["authors"] = info.author
    except Exception:
        pass
        
    # Attempt to extract title/abstract from first page using regex if metadata is empty
    if len(reader.pages) > 0:
        first_page_text = reader.pages[0].extract_text() or ""
        lines = [line.strip() for line in first_page_text.split('\n') if line.strip()]
        
        # Heuristic for Title: First few lines that are long or capitalized
        if metadata["title"] == "Unknown Title" and lines:
            # Let's guess the first line that is long enough and doesn't look like a header/metadata
            candidate_lines = []
            for line in lines[:5]:
                if not any(kw in line.lower() for kw in ["vol.", "issue", "http", "doi", "conference", "arxiv", "journal"]):
                    candidate_lines.append(line)
            if candidate_lines:
                metadata["title"] = " ".join(candidate_lines[:2])
                
        # Heuristic for Abstract
        abstract_match = re.search(r'(?i)abstract[\s\.:\n]+(.*?)(?=\n\s*(?:introduction|1\s+|i\.\s+|keywords|$))', first_page_text, re.DOTALL)
        if abstract_match:
            metadata["abstract"] = abstract_match.group(1).replace('\n', ' ').strip()
        else:
            # Take first few paragraphs from the parsed paragraphs
            first_paras = [p['text'] for p in paragraphs if 'abstract' in p['text'].lower()]
            if first_paras:
                metadata["abstract"] = first_paras[0]
            elif paragraphs:
                metadata["abstract"] = paragraphs[0]['text'][:500] + "..."

        # Heuristic for Year
        year_match = re.search(r'\b(19\d{2}|20\d{2})\b', first_page_text)
        if year_match:
            metadata["publication_year"] = int(year_match.group(1))
            
    return paragraphs, metadata

def chunk_paragraphs(paragraphs, max_chunk_chars=1200, overlap_chars=200):
    """
    Sub-chunks paragraphs that are too long while keeping source page and para_num.
    """
    chunks = []
    for p in paragraphs:
        text = p['text']
        if len(text) <= max_chunk_chars:
            chunks.append({
                'page': p['page'],
                'para_num': p['para_num'],
                'text': text
            })
        else:
            # Split with overlap
            start = 0
            while start < len(text):
                end = start + max_chunk_chars
                # If this is not the first chunk, back up slightly to overlap
                chunk_text = text[start:end]
                chunks.append({
                    'page': p['page'],
                    'para_num': p['para_num'],
                    'text': chunk_text
                })
                start += max_chunk_chars - overlap_chars
                if start >= len(text) - overlap_chars:
                    break
    return chunks

def get_file_hash(file_path):
    """Generate SHA-256 hash of file content to use as unique paper ID."""
    hasher = hashlib.sha256()
    with open(file_path, 'rb') as f:
        buf = f.read(65536)
        while len(buf) > 0:
            hasher.update(buf)
            buf = f.read(65536)
    return hasher.hexdigest()
