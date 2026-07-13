import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, UserCheck, Mic, FileUp, Loader, CheckCircle } from 'lucide-react';
import api from '../../api';

interface Message {
  sender: 'user' | 'assistant';
  content: string;
  source_guidelines?: string;
}

interface Patient {
  id: number;
  name: string;
}

type BookingStage = 'idle' | 'awaiting_details' | 'awaiting_email' | 'awaiting_confirmation';

interface BookingDraft {
  patientId: number | string;
  patientName: string;
  patientEmail: string;
  appointmentDate: string;
  appointmentTime: string;
  recipientEmail: string;
}

interface AIChatProps {
  activePatientId: number | null;
}

export default function AIChat({ activePatientId }: AIChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | string>('');
  const [bookingStage, setBookingStage] = useState<BookingStage>('idle');
  const [bookingDraft, setBookingDraft] = useState<BookingDraft>({
    patientId: '',
    patientName: '',
    patientEmail: '',
    appointmentDate: '',
    appointmentTime: '',
    recipientEmail: ''
  });
  
  const chatLogEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatLogEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchPatients = async () => {
    try {
      const response = await api.get('/doctor/patients');
      setPatients(response.data);
      if (response.data.length > 0) {
        setSelectedPatientId(activePatientId || response.data[0].id);
      }
    } catch (err) {
      console.error(err);
      setPatients([{ id: 1, name: 'Emily Thorne' }]);
      setSelectedPatientId(1);
    }
  };

  const getSelectedPatient = () => patients.find((p) => String(p.id) === String(selectedPatientId));

  const extractEmail = (text: string) => {
    const match = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/i);
    return match ? match[0] : '';
  };

  const extractDate = (text: string) => {
    const match = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    return match ? match[1] : '';
  };

  const extractTime = (text: string) => {
    const match = text.match(/\b(\d{1,2}:\d{2})(?:\s*(am|pm))?\b/i);
    if (!match) return '';

    const rawTime = match[1];
    const suffix = (match[2] || '').toLowerCase();
    if (!suffix) return rawTime;

    const [hoursString, minutes] = rawTime.split(':');
    let hours = parseInt(hoursString, 10);
    if (suffix === 'pm' && hours < 12) hours += 12;
    if (suffix === 'am' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  };

  const isYes = (text: string) => /^(yes|confirm|book it|book|ok|okay|sure)$/i.test(text.trim());
  const isNo = (text: string) => /^(no|cancel|stop|not now)$/i.test(text.trim());
  const isAppointmentIntent = (text: string) => /\b(book|schedule|appointment|visit|consultation)\b/i.test(text);

  const postAppointment = async (draft: BookingDraft) => {
    await api.post('/doctor/appointments', {
      patient_id: draft.patientId,
      appointment_date: draft.appointmentDate,
      appointment_time: draft.appointmentTime,
      recipient_email: draft.recipientEmail || draft.patientEmail
    });

    window.dispatchEvent(new Event('appointmentsUpdated'));
  };

  const handleBookingConversation = async (query: string) => {
    const selectedPatient = getSelectedPatient();
    const patientId = selectedPatientId || activePatientId || selectedPatient?.id || '';
    const patientName = selectedPatient?.name || 'the selected patient';
    const patientEmail = selectedPatient?.email || '';

    if (bookingStage === 'idle') {
      setBookingDraft({
        patientId,
        patientName,
        patientEmail,
        appointmentDate: '',
        appointmentTime: '',
        recipientEmail: ''
      });
      setBookingStage('awaiting_details');
      setMessages((prev) => [...prev, {
        sender: 'assistant',
        content: `I can book an appointment for ${patientName}. Please send the appointment date in YYYY-MM-DD format and the time in HH:MM format.`
      }]);
      return true;
    }

    if (bookingStage === 'awaiting_details') {
      const nextDate = extractDate(query) || bookingDraft.appointmentDate;
      const nextTime = extractTime(query) || bookingDraft.appointmentTime;

      if (!nextDate && !nextTime) {
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: 'Please share both the appointment date and time so I can prepare the booking.'
        }]);
        return true;
      }

      const updatedDraft = {
        ...bookingDraft,
        patientId,
        patientName,
        patientEmail,
        appointmentDate: nextDate,
        appointmentTime: nextTime,
      };

      setBookingDraft(updatedDraft);

      if (!nextDate || !nextTime) {
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: !nextDate
            ? 'I still need the appointment date in YYYY-MM-DD format.'
            : 'I still need the appointment time in HH:MM format.'
        }]);
        return true;
      }

      setBookingStage('awaiting_email');
      setMessages((prev) => [...prev, {
        sender: 'assistant',
        content: `Which email should I send the confirmation to? If you want, I can use the patient's registered email: ${patientEmail || 'not available yet'}.`
      }]);
      return true;
    }

    if (bookingStage === 'awaiting_email') {
      const emailFromMessage = extractEmail(query);
      const useDefaultEmail = /registered|default|same|patient\s*email|use patient/i.test(query);
      const recipientEmail = emailFromMessage || (useDefaultEmail ? patientEmail : '');

      if (!recipientEmail) {
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: `Please send the confirmation email address or say "use registered email" to use ${patientEmail || "the patient's email"}.`
        }]);
        return true;
      }

      const updatedDraft = {
        ...bookingDraft,
        recipientEmail,
      };
      setBookingDraft(updatedDraft);
      setBookingStage('awaiting_confirmation');
      setMessages((prev) => [...prev, {
        sender: 'assistant',
        content: `I have the details:\n- Patient: ${patientName}\n- Date: ${bookingDraft.appointmentDate || extractDate(query)}\n- Time: ${bookingDraft.appointmentTime || extractTime(query)}\n- Email: ${recipientEmail}\n\nReply yes to confirm booking or no to cancel.`
      }]);
      return true;
    }

    if (bookingStage === 'awaiting_confirmation') {
      if (isNo(query)) {
        setBookingStage('idle');
        setBookingDraft({
          patientId: '',
          patientName: '',
          patientEmail: '',
          appointmentDate: '',
          appointmentTime: '',
          recipientEmail: ''
        });
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: 'Booking cancelled. Tell me again when you want to book a new appointment.'
        }]);
        return true;
      }

      if (!isYes(query)) {
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: 'Please reply yes to confirm or no to cancel.'
        }]);
        return true;
      }

      try {
        await postAppointment(bookingDraft);
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: `Appointment booked successfully for ${bookingDraft.patientName} on ${bookingDraft.appointmentDate} at ${bookingDraft.appointmentTime}. A confirmation email has been sent to ${bookingDraft.recipientEmail || bookingDraft.patientEmail}.`
        }]);
      } catch (err: any) {
        console.error(err);
        setMessages((prev) => [...prev, {
          sender: 'assistant',
          content: err?.response?.data?.detail || 'I could not complete the booking. Please verify the date, time, and email, then try again.'
        }]);
      } finally {
        setBookingStage('idle');
        setBookingDraft({
          patientId: '',
          patientName: '',
          patientEmail: '',
          appointmentDate: '',
          appointmentTime: '',
          recipientEmail: ''
        });
      }
      return true;
    }

    return false;
  };

  useEffect(() => {
    fetchPatients();
  }, [activePatientId]);

  const handleSend = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const query = (customText || input).trim();
    if (!query) return;

    setInput('');
    setMessages(prev => [...prev, { sender: 'user', content: query }]);
    setLoading(true);

    try {
      const handledBookingFlow = isAppointmentIntent(query) || bookingStage !== 'idle';
      if (handledBookingFlow) {
        const handled = await handleBookingConversation(query);
        if (handled) return;
      }

      const response = await api.post('/ai/chat', {
        query,
        patient_id: selectedPatientId || null
      });

      setMessages(prev => [...prev, {
        sender: 'assistant',
        content: response.data.response,
        source_guidelines: response.data.source_guidelines
      }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        sender: 'assistant',
        content: "Unable to get a response from the clinical agent right now. Please try again."
      }]);
    } finally {
      setLoading(false);
    }
  };

  const triggerAudioMock = () => {
    alert("Audio consultation speech extraction active. Recording voice guidelines...");
    setInput("Recommend blood pressure adjustment timeline");
  };

  const triggerUploadMock = () => {
    alert("Parsing reference guidelines. PDF chunk splitter active.");
    setInput("ADAMetformin Treatment Pathway guidelines");
  };

  return (
    <div className="glass-card flex flex-col h-[calc(100vh-10rem)] rounded-xl overflow-hidden border-border-light bg-zinc-950/20 font-display animate-slideup">
      {/* Header bar */}
      <div className="px-6 py-4 border-b border-border-light flex flex-col md:flex-row md:items-center justify-between gap-4 bg-zinc-900/40">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-accent-blue animate-pulse" />
          <div>
            <h3 className="text-sm font-extrabold text-white">Full-Screen Clinical Intelligence</h3>
            <span className="text-[9px] font-mono text-secondary-muted uppercase tracking-wider">LangChain + FAISS + GPT Decision Support</span>
          </div>
        </div>

        {/* Patient contextual selection dropdown */}
        <div className="flex items-center gap-2 text-xs">
          <UserCheck className="w-4 h-4 text-accent-yellow" />
          <span className="text-secondary-muted font-semibold">Active context:</span>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none font-bold text-accent-yellow"
          >
            <option value="">None (General Guideline Query)</option>
            {patients.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg, i) => {
          const isUser = msg.sender === 'user';
          return (
            <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] space-y-2`}>
                <div className={`rounded-xl px-5 py-4 border leading-relaxed text-xs shadow-premium ${
                  isUser
                    ? 'bg-accent-blue border-accent-blue/30 text-white rounded-br-none'
                    : 'bg-zinc-900/50 border-border-light text-zinc-100 rounded-bl-none'
                }`}>
                  <div className="font-mono text-[9px] uppercase tracking-widest text-zinc-400 font-bold mb-2">
                    {isUser ? 'Attending Clinician' : 'AI Clinical Intelligence'}
                  </div>
                  <div className="whitespace-pre-line leading-relaxed">{msg.content}</div>
                </div>

                {/* Source guideline references overlay */}
                {msg.source_guidelines && (
                  <div className="bg-zinc-950 border border-border-light rounded-lg p-3 text-[9px] font-mono text-zinc-500 uppercase leading-normal">
                    <strong className="text-accent-blue block mb-1">Retrieved Guideline Snippet:</strong>
                    {msg.source_guidelines}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900/30 border border-border-light rounded-xl rounded-bl-none px-5 py-4 text-xs text-secondary-muted flex items-center gap-2">
              <Loader className="w-4 h-4 animate-spin text-accent-blue" />
              <span>Querying guideline vector indexes...</span>
            </div>
          </div>
        )}
        <div ref={chatLogEndRef} />
      </div>

      {/* Inputs controls */}
      <div className="p-4 border-t border-border-light bg-zinc-900/20 flex flex-col gap-3">
        {/* Suggestion tags */}
        <div className="flex gap-2 overflow-x-auto pb-1.5">
          <button 
            onClick={() => handleSend(undefined, "Summarize recent patient vitals and write evaluation")}
            className="text-[10px] font-mono tracking-tight font-bold bg-zinc-900 hover:bg-zinc-800 text-secondary-muted hover:text-white px-3 py-1.5 rounded-lg border border-border-light whitespace-nowrap transition-all"
          >
            Summarize active patient
          </button>
          <button 
            onClick={() => handleSend(undefined, "Show diabetes treatment pathways for HbA1c 8.5%")}
            className="text-[10px] font-mono tracking-tight font-bold bg-zinc-900 hover:bg-zinc-800 text-secondary-muted hover:text-white px-3 py-1.5 rounded-lg border border-border-light whitespace-nowrap transition-all"
          >
            Explain HbA1c guidelines
          </button>
          <button 
            onClick={() => handleSend(undefined, "What are the dose titration limits of Metformin?")}
            className="text-[10px] font-mono tracking-tight font-bold bg-zinc-900 hover:bg-zinc-800 text-secondary-muted hover:text-white px-3 py-1.5 rounded-lg border border-border-light whitespace-nowrap transition-all"
          >
            Metformin dose guidelines
          </button>
        </div>

        <form onSubmit={handleSend} className="flex gap-2">
          {/* Audio capture */}
          <button
            type="button"
            onClick={triggerAudioMock}
            className="p-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-border-light text-secondary-muted hover:text-white transition-all"
            title="Voice clinical notes recorder input"
          >
            <Mic className="w-4 h-4" />
          </button>
          
          {/* File guideline indexing */}
          <button
            type="button"
            onClick={triggerUploadMock}
            className="p-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-border-light text-secondary-muted hover:text-white transition-all"
            title="Index custom clinical PDF guideline standard"
          >
            <FileUp className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type clinical queries (e.g. ADA guidelines Metformin limits)..."
            className="flex-1 bg-black border border-border-light rounded-lg px-4 py-3 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-display"
          />
          
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-5 py-3 rounded-lg bg-accent-blue hover:bg-blue-600 disabled:bg-zinc-800 disabled:text-zinc-600 text-white font-bold transition-all shadow-glowBlue flex items-center gap-1.5 text-xs"
          >
            <Send className="w-3.5 h-3.5" />
            Send
          </button>
        </form>
      </div>

    </div>
  );
}
