from django.urls import path
from .views import RAGUploadReportView, RAGQueryView, ChatbotView, RAGIngestGuidelineView

urlpatterns = [
    # RAG system endpoints
    path('upload-report', RAGUploadReportView.as_view(), name='rag_upload_report'),
    path('query', RAGQueryView.as_view(), name='rag_query'),
    path('ingest-guideline', RAGIngestGuidelineView.as_view(), name='rag_ingest_guideline'),
    
    # AI chatbot endpoint compatibility mapping
    path('chat', ChatbotView.as_view(), name='ai_chat'),
]
