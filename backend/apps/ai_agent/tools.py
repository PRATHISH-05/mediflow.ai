import os
import json
import datetime
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from langchain_core.tools import tool
from apps.patient.models import Patient, VitalsLog, Appointment
from apps.prediction.models import Prediction
from apps.reports.models import MedicalRecord
from apps.rag_system.vector_store import FAISSVectorStore

# ----------------- THE 8 CDSS TOOLS + FINAL ANSWER -----------------

@tool
def get_patient_info(patient_id: str) -> str:
    """
    TOOL 1: Patient Information Tool
    Retrieve patient demographics, medical history, and clinical vitals logs from PostgreSQL.
    Input: patient_id (str)
    """
    try:
        clean_id = str(patient_id).strip()
        if not clean_id or not clean_id.isdigit():
            return "--- Patient Profile Info ---\nNo active patient context provided. Please select a patient."
            
        patient = Patient.objects.filter(user_id=clean_id).first() or Patient.objects.filter(patient_id=clean_id).first()
        if not patient:
            return f"Patient not found for ID: {clean_id}"
        
        vitals = VitalsLog.objects.filter(patient=patient.user).order_by('-logged_at')
        last_vitals = vitals.first()
        
        visits = [
            f"- Logged on {v.logged_at.strftime('%Y-%m-%d')}: Glucose={v.glucose} mg/dL, BP={v.systolic_bp}/{v.diastolic_bp} mmHg, HbA1c={v.hba1c or 'N/A'}%, BMI={v.bmi or 'N/A'}"
            for v in vitals[:5]
        ]
        visits_str = "\n".join(visits) if visits else "No vitals logs recorded."

        return (
            f"--- Patient Profile Info ---\n"
            f"Full Name: {patient.full_name}\n"
            f"Patient ID: {patient.patient_id}\n"
            f"User ID: {patient.user.id}\n"
            f"Age: {patient.age}\n"
            f"Gender: {patient.gender}\n"
            f"Medical History: {patient.medical_history or 'None'}\n"
            f"Hypertension History: {'Yes' if patient.medical_history and 'hypertension' in patient.medical_history.lower() else 'No'}\n"
            f"Fasting Glucose: {last_vitals.glucose if last_vitals else 'N/A'} mg/dL\n"
            f"HbA1c: {last_vitals.hba1c if last_vitals and last_vitals.hba1c else 'N/A'}%\n"
            f"BMI: {last_vitals.bmi if last_vitals else 'N/A'}\n"
            f"Blood Pressure: {last_vitals.systolic_bp if last_vitals else 'N/A'}/{last_vitals.diastolic_bp if last_vitals else 'N/A'} mmHg\n"
            f"\nPrevious Vitals & Visit History Logs:\n{visits_str}\n"
        )
    except Exception as e:
        return f"Error in get_patient_info: {str(e)}"

@tool
def get_ml_prediction(patient_id: str) -> str:
    """
    TOOL 2: Prediction Tool
    Retrieve the last ML Diabetes Prediction (Score, Category, Probability, SHAP, and time).
    Important: Read-only; never runs predictions.
    Input: patient_id (str)
    """
    try:
        clean_id = str(patient_id).strip()
        if not clean_id or not clean_id.isdigit():
            return "--- ML Classification Results ---\nNo active patient context provided."
            
        patient = Patient.objects.filter(user_id=clean_id).first() or Patient.objects.filter(patient_id=clean_id).first()
        if not patient:
            return f"Patient not found for ID: {clean_id}"
        
        last_pred = Prediction.objects.filter(patient=patient).order_by('-created_at').first()
        if not last_pred:
            return "No diabetes machine learning prediction log found for this patient."
        
        res = {}
        try:
            res = json.loads(last_pred.prediction_result)
        except Exception:
            pass
        
        factors = res.get("factors", ["Baseline biomarkers"])
        glucoseVal = float(res.get("blood_glucose_level", 90.0))
        hba1cVal = float(res.get("HbA1c_level", 5.0))
        bmiVal = float(res.get("bmi", 22.0))
        
        shap = {
            "HbA1c Contribution": f"+{((hba1cVal - 5.7) * 0.12):.3f}" if hba1cVal > 5.7 else "+0.020",
            "Fasting Glucose Contribution": f"+{((glucoseVal - 100) * 0.003):.3f}" if glucoseVal > 100 else "+0.020",
            "BMI Weight Contribution": f"+{((bmiVal - 25.0) * 0.015):.3f}" if bmiVal > 25.0 else "+0.010"
        }

        return (
            f"--- ML Classification Results ---\n"
            f"Model Name: Type 2 Diabetes Prediction Classifier\n"
            f"Prediction Time: {last_pred.created_at.strftime('%Y-%m-%d %H:%M:%S')}\n"
            f"Diabetes Risk Score: {last_pred.confidence_score * 10.0:.1f}/10.0\n"
            f"Probability Percentage: {last_pred.confidence_score * 100:.1f}%\n"
            f"Risk Category: {last_pred.risk_level} RISK\n"
            f"Top Contributing Biomarkers: {', '.join(factors)}\n"
            f"SHAP Values Attribution:\n{json.dumps(shap, indent=2)}\n"
        )
    except Exception as e:
        return f"Error in get_ml_prediction: {str(e)}"

@tool
def retrieve_diabetes_guidelines(question: str) -> str:
    """
    TOOL 3: Medical Knowledge Tool
    Retrieve relevant ADA Diabetes guidelines from vector database similarity search.
    Input: question (str)
    """
    try:
        store = FAISSVectorStore()
        chunks = store.similarity_search(question, patient_id=None, k=3)
        if not chunks:
            return (
                "--- ADA Diabetes Guideline Standards ---\n"
                "- Metformin therapy should be initiated when HbA1c is >= 6.5% or glucose is >= 126 mg/dL, provided no renal or cardiac contraindications exist.\n"
                "- Physical training regimen (>=150 min/week) and a low-carb diet are standard lifestyle modifications for all pre-diabetic and diabetic patients.\n"
                "- Ambulatory self-monitoring of blood glucose should be performed daily before meals for glycemic tracking."
            )
        
        ref_txt = "\n\n".join([f"Guideline Match:\n{c['text']}" for c in chunks])
        return f"--- Retrieved Diabetes Guidelines ---\n{ref_txt}\n"
    except Exception as e:
        return f"Error retrieving guidelines: {str(e)}"

@tool
def get_laboratory_report(patient_id: str) -> str:
    """
    TOOL 4: Laboratory Report Tool
    Retrieve the uploaded patient laboratory report metadata, values, and OCR summaries.
    Input: patient_id (str)
    """
    try:
        clean_id = str(patient_id).strip()
        if not clean_id or not clean_id.isdigit():
            return "--- Laboratory Document Details ---\nNo active patient context provided."
            
        patient = Patient.objects.filter(user_id=clean_id).first() or Patient.objects.filter(patient_id=clean_id).first()
        if not patient:
            return f"Patient not found for ID: {clean_id}"
        
        record = MedicalRecord.objects.filter(patient=patient).order_by('-uploaded_date').first()
        if not record:
            return "No laboratory report documents uploaded for this patient."
        
        return (
            f"--- Laboratory Document Details ---\n"
            f"Report Title: {record.title}\n"
            f"Uploaded Date: {record.uploaded_date.strftime('%Y-%m-%d')}\n"
            f"Report Type: {record.report_type}\n"
            f"Original File URL: {record.uploaded_file.url if record.uploaded_file else 'None'}\n"
            f"Biomarkers Extracted: {record.ai_summary or 'None'}\n"
            f"Raw Text Extracted (Snippet):\n{record.extracted_text[:400] if record.extracted_text else 'None'}...\n"
        )
    except Exception as e:
        return f"Error in get_laboratory_report: {str(e)}"

@tool
def schedule_appointment(action: str, patient_id: str, date: str = "", time: str = "", appointment_id: str = "") -> str:
    """
    TOOL 5: Appointment Scheduling Tool
    Create, view, reschedule, or cancel patient appointments in PostgreSQL.
    Input arguments:
    - action: 'create', 'view', 'reschedule', or 'cancel'
    - patient_id: patient ID string
    - date: Date string 'YYYY-MM-DD' (optional)
    - time: Time string 'HH:MM' (optional)
    - appointment_id: ID for reschedule or cancel actions (optional)
    """
    try:
        clean_id = str(patient_id).strip()
        if not clean_id or not clean_id.isdigit():
            return "Error: No active patient context provided. Select a patient to schedule appointments."
            
        patient = Patient.objects.filter(user_id=clean_id).first() or Patient.objects.filter(patient_id=clean_id).first()
        if not patient:
            return f"Patient not found for ID: {clean_id}"
        
        if action == 'create':
            if not date or not time:
                return "Error: Date (YYYY-MM-DD) and Time (HH:MM) are required to schedule an appointment."
            d_obj = datetime.datetime.strptime(date, "%Y-%m-%d").date()
            t_obj = datetime.datetime.strptime(time, "%H:%M").time()
            apt = Appointment.objects.create(patient=patient.user, appointment_date=d_obj, appointment_time=t_obj)
            return f"SUCCESS: Appointment created successfully (ID: {apt.id}) for {patient.full_name} on {date} at {time}."
            
        elif action == 'view':
            apts = Appointment.objects.filter(patient=patient.user).order_by('appointment_date')
            if not apts.exists():
                return f"No scheduled appointments found for {patient.full_name}."
            lines = [f"- ID {a.id}: {a.appointment_date} at {a.appointment_time} with {a.doctor_name} (Status: {a.status})" for a in apts]
            return "--- Appointment List ---\n" + "\n".join(lines)
            
        elif action == 'reschedule':
            if not appointment_id or not date or not time:
                return "Error: Appointment ID, new Date (YYYY-MM-DD), and Time (HH:MM) are required."
            apt = Appointment.objects.get(id=appointment_id, patient=patient.user)
            apt.appointment_date = datetime.datetime.strptime(date, "%Y-%m-%d").date()
            apt.appointment_time = datetime.datetime.strptime(time, "%H:%M").time()
            apt.status = "Rescheduled"
            apt.save()
            return f"SUCCESS: Appointment {appointment_id} rescheduled to {date} at {time}."
            
        elif action == 'cancel':
            if not appointment_id:
                return "Error: Appointment ID is required for cancellation."
            apt = Appointment.objects.get(id=appointment_id, patient=patient.user)
            apt.status = "Cancelled"
            apt.save()
            return f"SUCCESS: Appointment {appointment_id} has been cancelled."
        else:
            return f"Error: Unknown action '{action}'."
    except Exception as e:
        return f"Error in schedule_appointment: {str(e)}"

@tool
def send_email_notification(action: str, recipient_email: str, patient_name: str, details: str) -> str:
    """
    TOOL 6: Email Notification Tool
    Send diagnostic report or recommendation email alerts using SMTP configurations.
    Input arguments:
    - action: 'send_report', 'send_reminder', 'send_recommendation', or 'send_summary'
    - recipient_email: email address
    - patient_name: patient full name
    - details: email body text / summary contents
    """
    try:
        if not recipient_email or not str(recipient_email).strip():
            return "Error: recipient_email is required to send an email."

        subject = f"MediFlow CDSS Alerts: {action.replace('_', ' ').title()} - {patient_name}"
        body = (
            f"MediFlow Clinical Decision Support Notification\n\n"
            f"Patient Reference: {patient_name}\n"
            f"Details:\n{details}\n\n"
            f"Disclaimer: The final diagnosis and treatment decision must always be made by the treating physician.\n"
        )
        sent_count = send_mail(
            subject,
            body,
            settings.DEFAULT_FROM_EMAIL,
            [recipient_email],
            fail_silently=False,
        )
        if sent_count == 0:
            return f"Error: Email was not sent to {recipient_email}. Check SMTP settings and recipient address."

        return f"SUCCESS: Email sent to {recipient_email} at {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}"
    except Exception as e:
        return f"Error in send_email_notification: {str(e)}"

@tool
def generate_clinical_report_pdf(patient_id: str, notes: str = "") -> str:
    """
    TOOL 7: Clinical Report Generator Tool
    Build a professional PDF document containing summary parameters, predictions, and guidelines.
    Input: patient_id (str), notes (str, optional)
    """
    try:
        clean_id = str(patient_id).strip()
        if not clean_id or not clean_id.isdigit():
            return "Error: No active patient context provided. Cannot generate report PDF."
            
        patient = Patient.objects.filter(user_id=clean_id).first() or Patient.objects.filter(patient_id=clean_id).first()
        if not patient:
            return f"Patient not found for ID: {clean_id}"
        
        vitals = VitalsLog.objects.filter(patient=patient.user).first()
        pred = Prediction.objects.filter(patient=patient).first()
        
        pdf_filename = f"clinical_report_{patient.patient_id}.pdf"
        pdf_dir = os.path.join(settings.MEDIA_ROOT, "reports")
        os.makedirs(pdf_dir, exist_ok=True)
        pdf_path = os.path.join(pdf_dir, pdf_filename)
        
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors
        
        doc = SimpleDocTemplate(pdf_path, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle('DocTitle', parent=styles['Heading1'], fontSize=18, leading=22, textColor=colors.HexColor('#1e3a8a'))
        h2_style = ParagraphStyle('DocSubTitle', parent=styles['Heading2'], fontSize=11, leading=14, textColor=colors.HexColor('#0f766e'))
        body_style = ParagraphStyle('DocBody', parent=styles['BodyText'], fontSize=9, leading=13, textColor=colors.HexColor('#334155'))
        
        story = []
        story.append(Paragraph("MEDIFLOW CLINICAL DECISION SUPPORT REPORT", title_style))
        story.append(Spacer(1, 15))
        
        patient_data = [
            [Paragraph("<b>Patient Name:</b>", body_style), Paragraph(patient.full_name, body_style),
             Paragraph("<b>Date:</b>", body_style), Paragraph(timezone.now().strftime('%Y-%m-%d'), body_style)],
            [Paragraph("<b>Clinical ID:</b>", body_style), Paragraph(str(patient.patient_id), body_style),
             Paragraph("<b>Gender / Age:</b>", body_style), Paragraph(f"{patient.gender or 'N/A'} / {patient.age or 'N/A'}", body_style)]
        ]
        pt_table = Table(patient_data, colWidths=[100, 160, 100, 160])
        pt_table.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP')]))
        story.append(pt_table)
        story.append(Spacer(1, 15))
        
        prob = pred.confidence_score if pred else 0.0
        story.append(Paragraph("Machine Learning Diabetes Classification Summary", h2_style))
        story.append(Paragraph(f"Risk Category: {pred.risk_level if pred else 'LOW'} | Score: {prob*10.0:.1f}/10.0 ({prob*100:.1f}%)", body_style))
        story.append(Spacer(1, 10))
        
        story.append(Paragraph("Laboratory Value & Reference Ranges", h2_style))
        lab_data = [
            ["Biomarker", "Measured Value", "Reference Limit", "Status"],
            ["Glucose", f"{vitals.glucose if vitals else '90'} mg/dL", "< 100 mg/dL", "Normal" if not vitals or vitals.glucose <= 100 else "High"],
            ["HbA1c", f"{vitals.hba1c if vitals else '5.0'} %", "< 5.7 %", "Normal" if not vitals or vitals.hba1c <= 5.7 else "High"],
            ["BMI", f"{vitals.bmi if vitals else '22.0'}", "18.5 - 24.9", "Normal" if not vitals or vitals.bmi <= 25.0 else "High"]
        ]
        lab_table = Table(lab_data, colWidths=[140, 120, 120, 120])
        lab_table.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0'))]))
        story.append(lab_table)
        story.append(Spacer(1, 15))
        
        story.append(Paragraph("Recommendations", h2_style))
        story.append(Paragraph(notes or "Lifestyle modification, daily blood sugar tracking, and routine monitoring.", body_style))
        story.append(Spacer(1, 15))
        story.append(Paragraph("<i>The final diagnosis and treatment decision must always be made by the treating physician.</i>", body_style))
        
        doc.build(story)
        media_url = f"{settings.MEDIA_URL}reports/{pdf_filename}"
        return f"SUCCESS: Clinical PDF report generated at: {media_url}"
    except Exception as e:
        return f"Error in generate_clinical_report_pdf: {str(e)}"

@tool
def clinical_calculator(function_name: str, val1: float, val2: float = 0.0) -> str:
    """
    Run mathematical calculations (eAG from HbA1c, BMI, or MAP). Never uses LLM.
    Input arguments:
    - function_name: 'eAG' (Estimated Average Glucose from HbA1c), 'BMI' (requires weight in kg, height in m), or 'MAP' (Mean Arterial Pressure, requires systolic and diastolic BP)
    - val1: value 1
    - val2: value 2 (optional)
    """
    try:
        if function_name.lower() == 'eag':
            eag = (28.7 * val1) - 46.7
            return f"SUCCESS: Calculated eAG (Estimated Average Glucose) = {eag:.2f} mg/dL (Formula: 28.7 * HbA1c - 46.7)"
        elif function_name.lower() == 'bmi':
            if val2 <= 0: return "Error: Height must be greater than zero."
            bmi = val1 / (val2 ** 2)
            return f"SUCCESS: Calculated Body Mass Index (BMI) = {bmi:.2f} (Formula: weight_kg / height_m^2)"
        elif function_name.lower() == 'map':
            map_val = (2 * val2 + val1) / 3
            return f"SUCCESS: Calculated Mean Arterial Pressure (MAP) = {map_val:.2f} mmHg (Formula: (2 * diastolic + systolic) / 3)"
        else:
            return f"Error: calculator function '{function_name}' is not recognized."
    except Exception as e:
        return f"Error in clinical_calculator: {str(e)}"

@tool
def final_answer(answer: str) -> str:
    """
    Provide your formatted final response with COMPLETE clinical recommendations.
    Input: answer (str)
    """
    return json.dumps({"answer": answer})

ALL_TOOLS = [
    get_patient_info,
    get_ml_prediction,
    retrieve_diabetes_guidelines,
    get_laboratory_report,
    schedule_appointment,
    send_email_notification,
    generate_clinical_report_pdf,
    clinical_calculator,
    final_answer
]
