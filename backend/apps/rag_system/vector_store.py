import os
import json
import re
import hashlib
import numpy as np
from django.conf import settings
from langchain_core.embeddings import Embeddings


class LocalHashEmbeddings(Embeddings):
    def __init__(self, dimension=384):
        self.dimension = dimension

    def _embed_text(self, text: str) -> list[float]:
        # Clean text and split to words
        words = re.findall(r'\w+', text.lower())
        vector = np.zeros(self.dimension, dtype=np.float32)
        if not words:
            return vector.tolist()
            
        for word in words:
            # Deterministic hash mapping
            h = int(hashlib.md5(word.encode('utf-8')).hexdigest(), 16)
            idx = h % self.dimension
            sign = 1 if ((h >> 8) & 1) == 0 else -1
            vector[idx] += sign
            
        # Add bigrams for context
        for i in range(len(words) - 1):
            bigram = f"{words[i]} {words[i+1]}"
            h = int(hashlib.md5(bigram.encode('utf-8')).hexdigest(), 16)
            idx = h % self.dimension
            sign = 1 if ((h >> 8) & 1) == 0 else -1
            vector[idx] += 0.5 * sign
            
        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
            
        return vector.tolist()

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed_text(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed_text(text)

class FAISSVectorStore:
    def __init__(self):
        # Read path from Django settings or use default
        self.faiss_path = getattr(settings, 'FAISS_PATH', os.path.join(settings.BASE_DIR, 'faiss_index'))
        os.makedirs(self.faiss_path, exist_ok=True)
        self.metadata_file = os.path.join(self.faiss_path, 'metadata.json')
        self.faiss_index_file = os.path.join(self.faiss_path, 'index.faiss')

    def _load_metadata(self) -> list:
        if os.path.exists(self.metadata_file):
            try:
                with open(self.metadata_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception as e:
                print(f"Error loading RAG metadata JSON: {e}")
        return []

    def _save_metadata(self, data: list):
        with open(self.metadata_file, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def _get_embeddings(self):
        openai_key = os.getenv("OPENAI_API_KEY")
        if openai_key:
            try:
                from langchain_openai import OpenAIEmbeddings
                return OpenAIEmbeddings(openai_api_key=openai_key), "openai"
            except Exception:
                pass
        return LocalHashEmbeddings(), "local"

    def save_document(self, report_id: int, patient_id: int, chunks: list[str], key_points: str):
        """
        Saves chunks, report/patient identifiers and keypoints to the metadata database.
        Builds FAISS index using LangChain.
        """
        # 1. Update metadata.json
        metadata_db = self._load_metadata()
        
        # Remove existing record if same report_id is re-indexed
        metadata_db = [item for item in metadata_db if item.get('report_id') != report_id]
        
        metadata_db.append({
            "report_id": report_id,
            "patient_id": patient_id,
            "key_points": key_points,
            "chunks": chunks,
            "is_guideline": False
        })
        self._save_metadata(metadata_db)

        # 2. Touch index.faiss to ensure the file exists as requested (will be overwritten by FAISS if successful)
        if not os.path.exists(self.faiss_index_file):
            with open(self.faiss_index_file, 'w') as f:
                f.write('')

        # 3. Create FAISS index using LangChain
        if len(chunks) > 0:
            try:
                from langchain_community.vectorstores import FAISS
                
                embeddings, emb_type = self._get_embeddings()
                
                # Create langchain documents
                from langchain.docstore.document import Document
                docs = []
                for chunk in chunks:
                    docs.append(Document(
                        page_content=chunk,
                        metadata={
                            "report_id": report_id,
                            "patient_id": patient_id,
                            "is_guideline": False,
                            "key_points": key_points
                        }
                    ))
                
                # Check if index already exists (by checking index.pkl)
                index_dir = self.faiss_path
                if os.path.exists(os.path.join(index_dir, "index.pkl")):
                    try:
                        db = FAISS.load_local(index_dir, embeddings, allow_dangerous_deserialization=True)
                    except Exception:
                        # If load fails (e.g. because of embedding type mismatch), try other embedding type
                        openai_key = os.getenv("OPENAI_API_KEY")
                        if emb_type == "openai":
                            other_emb = LocalHashEmbeddings()
                        else:
                            try:
                                from langchain_openai import OpenAIEmbeddings
                                other_emb = OpenAIEmbeddings(openai_api_key=openai_key)
                            except Exception:
                                other_emb = LocalHashEmbeddings()
                        db = FAISS.load_local(index_dir, other_emb, allow_dangerous_deserialization=True)
                    
                    db.add_documents(docs)
                else:
                    db = FAISS.from_documents(docs, embeddings)
                
                db.save_local(index_dir)
                print(f"FAISS index built and saved to {index_dir}")
            except Exception as e:
                print(f"FAISS index creation failed: {e}. Falling back to metadata.json search.")

    def save_guideline(self, guideline_id: int, title: str, chunks: list[str], key_points: str = '', source: str = ''):
        """
        Index a clinical guideline into the vector store. Guidelines are stored with is_guideline=True
        so they can be prioritized during similarity search.
        """
        metadata_db = self._load_metadata()
        # Remove existing guideline if same id
        metadata_db = [item for item in metadata_db if not (item.get('is_guideline') and item.get('report_id') == guideline_id)]
        metadata_db.append({
            "report_id": guideline_id,
            "patient_id": None,
            "title": title,
            "key_points": key_points,
            "chunks": chunks,
            "is_guideline": True,
            "source": source
        })
        self._save_metadata(metadata_db)

        # Index in FAISS similarly to reports
        if len(chunks) > 0:
            try:
                from langchain_community.vectorstores import FAISS
                embeddings, emb_type = self._get_embeddings()
                from langchain.docstore.document import Document
                docs = []
                for chunk in chunks:
                    docs.append(Document(
                        page_content=chunk,
                        metadata={
                            "report_id": guideline_id,
                            "patient_id": None,
                            "is_guideline": True,
                            "key_points": key_points,
                            "title": title,
                            "source": source
                        }
                    ))

                index_dir = self.faiss_path
                if os.path.exists(os.path.join(index_dir, "index.pkl")):
                    try:
                        db = FAISS.load_local(index_dir, embeddings, allow_dangerous_deserialization=True)
                    except Exception:
                        openai_key = os.getenv("OPENAI_API_KEY")
                        if emb_type == "openai":
                            other_emb = LocalHashEmbeddings()
                        else:
                            try:
                                from langchain_openai import OpenAIEmbeddings
                                other_emb = OpenAIEmbeddings(openai_api_key=openai_key)
                            except Exception:
                                other_emb = LocalHashEmbeddings()
                        db = FAISS.load_local(index_dir, other_emb, allow_dangerous_deserialization=True)

                    db.add_documents(docs)
                else:
                    db = FAISS.from_documents(docs, embeddings)

                db.save_local(index_dir)
                print(f"FAISS guideline index updated and saved to {index_dir}")
            except Exception as e:
                print(f"FAISS guideline index creation failed: {e}. Falling back to metadata.json search.")

    def similarity_search(self, query: str, patient_id: int = None, k: int = 2) -> list[dict]:
        """
        Searches the vector store. Uses FAISS if available, falls back to keyword matching.
        """
        index_dir = self.faiss_path
        
        if os.path.exists(os.path.join(index_dir, "index.pkl")):
            try:
                from langchain_community.vectorstores import FAISS
                
                embeddings, emb_type = self._get_embeddings()
                try:
                    db = FAISS.load_local(index_dir, embeddings, allow_dangerous_deserialization=True)
                except Exception:
                    # If load fails (e.g. because of embedding type mismatch), try other embedding type
                    openai_key = os.getenv("OPENAI_API_KEY")
                    if emb_type == "openai":
                        other_emb = LocalHashEmbeddings()
                    else:
                        try:
                            from langchain_openai import OpenAIEmbeddings
                            other_emb = OpenAIEmbeddings(openai_api_key=openai_key)
                        except Exception:
                            other_emb = LocalHashEmbeddings()
                    db = FAISS.load_local(index_dir, other_emb, allow_dangerous_deserialization=True)
                
                # Perform search
                # First search across all docs (including guidelines). We'll prioritize matching guideline docs
                results = db.similarity_search(query, k=k * 4)
                
                # Filter results by patient_id if provided. Also prefer guideline documents
                filtered_results = []
                guideline_hits = []
                for doc in results:
                    doc_patient_id = doc.metadata.get('patient_id')
                    is_guideline = doc.metadata.get('is_guideline', False)
                    if is_guideline:
                        guideline_hits.append({
                            "text": doc.page_content,
                            "report_id": doc.metadata.get('report_id'),
                            "patient_id": doc.metadata.get('patient_id'),
                            "key_points": doc.metadata.get('key_points')
                        })
                        continue
                    if patient_id is not None and int(doc_patient_id) != int(patient_id):
                        continue
                    filtered_results.append({
                        "text": doc.page_content,
                        "report_id": doc.metadata.get('report_id'),
                        "patient_id": doc_patient_id,
                        "key_points": doc.metadata.get('key_points')
                    })
                    if len(filtered_results) >= k:
                        break
                # If we have guideline hits, prepend them (but cap overall by k)
                combined = guideline_hits + filtered_results
                return combined[:k]
            except Exception as e:
                print(f"FAISS similarity search failed: {e}. Falling back to metadata search.")

        # In-memory keyword fallback search
        metadata_db = self._load_metadata()
        query_words = [w.lower() for w in re.findall(r'\w+', query) if len(w) > 3]
        matches = []

        for record in metadata_db:
            rec_patient_id = record.get("patient_id")
            if patient_id is not None and int(rec_patient_id) != int(patient_id):
                continue

            for chunk in record.get("chunks", []):
                score = 0
                chunk_lower = chunk.lower()
                for qw in query_words:
                    if qw in chunk_lower:
                        score += 1
                if score > 0:
                    matches.append((score, {
                        "text": chunk,
                        "report_id": record.get("report_id"),
                        "patient_id": rec_patient_id,
                        "key_points": record.get("key_points")
                    }))

        # Sort matches by score descending
        matches.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in matches[:k]]

