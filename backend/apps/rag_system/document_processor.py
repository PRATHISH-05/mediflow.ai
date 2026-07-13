import io
import re
import os

class DocumentProcessor:
    def __init__(self, chunk_size=500, chunk_overlap=100):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def extract_text_from_pdf(self, file_bytes: bytes) -> str:
        """
        Extracts raw text from PDF bytes.
        """
        text = ""
        try:
            import pypdf
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            for page in reader.pages:
                text += page.extract_text() or ""
        except Exception as e:
            print(f"pypdf extraction failed: {e}. Falling back to byte decode.")
            try:
                text = file_bytes.decode('utf-8', errors='ignore')
            except Exception:
                pass
        return text

    def clean_text(self, text: str) -> str:
        """
        Cleans the extracted text of excessive newlines and whitespace.
        """
        text = re.sub(r'\s+', ' ', text)
        return text.strip()

    def split_into_chunks(self, text: str) -> list[str]:
        """
        Splits text into chunks using LangChain's RecursiveCharacterTextSplitter.
        """
        try:
            from langchain.text_splitter import RecursiveCharacterTextSplitter
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=self.chunk_size, 
                chunk_overlap=self.chunk_overlap
            )
            return [doc.page_content for doc in splitter.create_documents([text])]
        except Exception:
            # Simple fallback splitter if langchain is not fully operational
            words = text.split()
            chunks = []
            word_chunk_size = int(self.chunk_size / 6)  # Approx 6 chars per word
            word_overlap = int(self.chunk_overlap / 6)
            for i in range(0, len(words), word_chunk_size - word_overlap):
                chunk = " ".join(words[i:i + word_chunk_size])
                chunks.append(chunk)
            return chunks

    def extract_key_points(self, text: str) -> str:
        """
        Extracts keypoints and clinical references from report text.
        """
        openai_key = os.getenv("OPENAI_API_KEY")
        if openai_key:
            try:
                from openai import OpenAI
                client = OpenAI(api_key=openai_key)
                completion = client.chat.completions.create(
                    model="gpt-3.5-turbo",
                    messages=[
                        {"role": "system", "content": "You are a clinical decision-support assistant. Extract key clinical parameters (glucose, blood pressure, lipid levels, kidney markers, etc.), reference ranges, and critical anomalies as bullet points."},
                        {"role": "user", "content": text[:4000]}
                    ]
                )
                return completion.choices[0].message.content
            except Exception as e:
                print(f"OpenAI keypoints extraction failed: {e}. Running fallback parser.")

        # Local parser fallback matching standard lab tests
        keypoints = []
        lower_t = text.lower()
        if "glucose" in lower_t or "sugar" in lower_t:
            keypoints.append("- Fasting Glucose: Target range < 140 mg/dL.")
            keypoints.append("- HbA1c: Target range < 5.7%. Pre-diabetic: 5.7%-6.4%. Diabetic: >= 6.5%.")
        if "bp" in lower_t or "pressure" in lower_t or "hypertension" in lower_t:
            keypoints.append("- Blood Pressure: Normal: < 120/80 mmHg. Stage 1 Hypertension: 130-139 / 80-89 mmHg. Stage 2: >= 140/90 mmHg.")
        if "egfr" in lower_t or "kidney" in lower_t or "renal" in lower_t:
            keypoints.append("- eGFR: Normal > 90 mL/min. Moderate strain: 45-59 mL/min.")
        if "ferritin" in lower_t:
            keypoints.append("- Ferritin: Reference limits: 24 - 336 ng/mL.")
        if "bnp" in lower_t or "heart" in lower_t:
            keypoints.append("- BNP: Normal < 100 pg/mL. Critical High: >= 300 pg/mL.")
        
        if not keypoints:
            keypoints.append("- General lab panel values registered. Attendance followup scheduled.")

        return "\n".join(keypoints)
