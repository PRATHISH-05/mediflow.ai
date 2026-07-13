from django.urls import path
from .views import (
    ReportUploadView,
    ManualReportView,
    PatientReportsListView,
    ExistingReportAnalyzeView,
    ReportDetailView
)

urlpatterns = [
    path('upload', ReportUploadView.as_view(), name='report_upload'),
    path('manual', ManualReportView.as_view(), name='report_manual_create'),
    path('patient/<int:patient_id>', PatientReportsListView.as_view(), name='patient_reports_list'),
    path('reanalyze/<int:report_id>', ExistingReportAnalyzeView.as_view(), name='report_reanalyze_existing'),
    path('<int:id>', ReportDetailView.as_view(), name='report_detail'),
]
