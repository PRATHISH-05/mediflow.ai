from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include([
        # Authentication
        path('auth/', include('apps.authentication.urls')),
        
        # Doctor (both /doctor/ and /doctors/ supported)
        path('doctor/', include('apps.doctor.urls')),
        path('doctors/', include('apps.doctor.urls')),
        
        # Patient (both /patient/ and /patients/ supported)
        path('patient/', include('apps.patient.urls')),
        path('patients/', include('apps.patient.urls')),
        
        # Reports
        path('reports/', include('apps.reports.urls')),
        
        # Predictions & ML
        path('', include('apps.prediction.urls')),
        
        # RAG / AI Chat (both /rag/ and /ai/ supported)
        path('rag/', include('apps.rag_system.urls')),
        path('ai/', include('apps.rag_system.urls')),
    ])),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
