from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.utils import timezone
from apps.authentication.permissions import IsAnyUser
from apps.patient.models import Patient
from apps.reports.models import MedicalRecord
from apps.rag_system.document_processor import DocumentProcessor
from apps.rag_system.vector_store import FAISSVectorStore
from apps.rag_system.models import RAGMetadata
from apps.rag_system.rag_model import RAGModel
from apps.reports.pdf_extractor import extract_data_from_image

def sanitize_db_string(text: str) -> str:
    """
    Sanitizes strings to be compatible with Windows-1252 / ASCII character sets
    to prevent PostgreSQL database encoding conversion exceptions on Windows system installs.
    """
    if not text:
        return ""
    try:
        return text.encode('windows-1252', errors='ignore').decode('windows-1252')
    except Exception:
        return text.encode('ascii', errors='ignore').decode('ascii')

class RAGUploadReportView(APIView):
    permission_classes = [IsAnyUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, *args, **kwargs):
        patient_id = request.data.get('patient_id')
        uploaded_file = request.FILES.get('file')

        if not patient_id or not uploaded_file:
            return Response(
                {"detail": "patient_id and file are required form fields."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Retrieve patient
        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response(
                {"detail": "Patient not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            file_bytes = uploaded_file.read()
            ext = uploaded_file.name.split('.')[-1].lower() if '.' in uploaded_file.name else ''
            is_image = ext in ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp']

            if is_image:
                # 1. Image vision processing
                extracted = extract_data_from_image(file_bytes, uploaded_file.name, patient_id=patient.patient_id)
                raw_text = extracted["raw_text"]
                key_points = extracted["key_points"]
                
                doc_processor = DocumentProcessor()
                clean_text = doc_processor.clean_text(raw_text)
                chunks = doc_processor.split_into_chunks(clean_text)
            else:
                # 1. OCR PDF Extraction
                doc_processor = DocumentProcessor()
                raw_text = doc_processor.extract_text_from_pdf(file_bytes)
                
                # 2. Preprocess & Chunk
                clean_text = doc_processor.clean_text(raw_text)
                chunks = doc_processor.split_into_chunks(clean_text)
                key_points = doc_processor.extract_key_points(clean_text)

            # 3. Create Medical Record database entry (with string sanitization)
            record = MedicalRecord.objects.create(
                patient=patient,
                title=f"RAG Index - {uploaded_file.name}",
                uploaded_file=uploaded_file,
                report_type=uploaded_file.name.split('.')[-1].upper() if '.' in uploaded_file.name else 'PDF',
                extracted_text=sanitize_db_string(raw_text),
                ai_summary=sanitize_db_string(key_points),
                risk_prediction="LOW",
                normal_comparison="RAG extraction parameters parsed.",
                uploaded_date=timezone.now()
            )

            # 4. Store in FAISS
            vector_store = FAISSVectorStore()
            vector_store.save_document(record.report_id, patient.patient_id, chunks, key_points)

            # 5. Create RAG Metadata entry in DB (with string sanitization)
            RAGMetadata.objects.create(
                report=record,
                patient=patient,
                key_points=sanitize_db_string(key_points)
            )

            return Response({
                "message": "Report processed and indexed in FAISS successfully.",
                "report_id": record.report_id,
                "key_points": key_points,
                "chunks_count": len(chunks)
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {"detail": f"RAG processing failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class RAGQueryView(APIView):
    permission_classes = [IsAnyUser]

    def post(self, request, *args, **kwargs):
        query = request.data.get('query')
        patient_id = request.data.get('patient_id')

        if not query:
            return Response(
                {"detail": "query is a required field."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            from apps.ai_agent.agent import CustomAgentExecuter
            executer = CustomAgentExecuter()
            agent_result = executer.invoke(query, patient_id=str(patient_id) if patient_id else "")
            result_text = agent_result["output"]
            
            return Response({
                "response": result_text,
                "retrieved_chunks": [],
                "key_points": ""
            }, status=status.HTTP_200_OK)
        except Exception as e:
            import traceback
            import os
            try:
                log_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'django_error.log')
                with open(log_path, 'a') as f:
                    f.write(f"\n--- Exception at {timezone.now().isoformat()} ---\n")
                    traceback.print_exc(file=f)
            except Exception:
                pass
            return Response(
                {"detail": f"RAG query generation failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class ChatbotView(APIView):
    permission_classes = [IsAnyUser]

    def post(self, request, *args, **kwargs):
        query = request.data.get('query')
        patient_id = request.data.get('patient_id')

        if not query:
            return Response(
                {"detail": "query is a required parameter."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            from apps.ai_agent.agent import CustomAgentExecuter
            executer = CustomAgentExecuter()
            agent_result = executer.invoke(query, patient_id=str(patient_id) if patient_id else "")
            result_text = agent_result["output"]
            
            return Response({
                "response": result_text,
                "source_guidelines": "MediFlow Clinic Reference Standards"
            }, status=status.HTTP_200_OK)
        except Exception as e:
            import traceback
            import os
            try:
                log_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'django_error.log')
                with open(log_path, 'a') as f:
                    f.write(f"\n--- Exception at {timezone.now().isoformat()} ---\n")
                    traceback.print_exc(file=f)
            except Exception:
                pass
            return Response(
                {"detail": f"Chatbot query generation failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class RAGIngestGuidelineView(APIView):
    """
    Ingest clinical guideline text or PDF into the RAG guideline index.
    Accepts either 'text' (string) or a file upload under 'file'.
    """
    permission_classes = [IsAnyUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, *args, **kwargs):
        title = request.data.get('title') or request.data.get('name') or 'Guideline'
        source = request.data.get('source') or 'Unknown'
        text = request.data.get('text')
        uploaded_file = request.FILES.get('file')

        if not text and not uploaded_file:
            return Response({"detail": "Either 'text' or 'file' must be provided."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            doc_processor = DocumentProcessor()
            if uploaded_file:
                file_bytes = uploaded_file.read()
                raw_text = doc_processor.extract_text_from_pdf(file_bytes)
            else:
                raw_text = text

            clean_text = doc_processor.clean_text(raw_text)
            chunks = doc_processor.split_into_chunks(clean_text)
            key_points = doc_processor.extract_key_points(clean_text)

            # Save into vector store as guideline
            store = FAISSVectorStore()
            # Use a negative id space for guidelines to avoid colliding with report ids
            import random
            guideline_id = random.randint(1000000, 9999999)
            store.save_guideline(guideline_id, title, chunks, key_points=key_points, source=source)

            return Response({"message": "Guideline indexed successfully.", "guideline_id": guideline_id, "chunks": len(chunks)}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"detail": f"Guideline ingestion failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
