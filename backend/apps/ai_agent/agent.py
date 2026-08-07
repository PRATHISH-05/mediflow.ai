import os
import json
from pathlib import Path

try:
    from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
except ImportError:
    from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder

from langchain_openai import ChatOpenAI
from langchain_core.messages import BaseMessage, ToolMessage, HumanMessage, AIMessage
from langchain_core.runnables import RunnableSerializable
from apps.ai_agent.tools import ALL_TOOLS

SYSTEM_MESSAGE = """You are an expert AI Clinical Decision Support Assistant.
You assist healthcare professionals and patients with medical questions, patient context, laboratory reports, risk prediction, guidelines, calculations, appointments, and notifications.

Respond naturally in plain language or short markdown when it helps readability.
Do not force a fixed report template, and do not invent patient details, lab values, risk scores, or recommendations.
Use the available tools only when they help answer the user's question.
If the question is general chat, answer directly without tools.
If the question needs patient data, use the tools and summarize the results conversationally.

When relevant, you may include a brief safety note that the final diagnosis and treatment decision must always be made by the treating physician.

You have access to an indexed clinical guideline database (via tools). When relevant, consult and prefer guideline recommendations from the index and cite their source.

Tools available:
1. get_patient_info - Retrieve demographics, history, and vitals logs.
2. get_ml_prediction - Retrieve ML diabetes risk category and SHAP values.
3. retrieve_diabetes_guidelines - Search ADA diabetes guidelines.
4. get_laboratory_report - Retrieve lab metadata and parsed values.
5. schedule_appointment - CRUD appointments.
6. send_email_notification - Send diagnostic emails.
7. generate_clinical_report_pdf - Generate downloadable clinical reports.
8. clinical_calculator - Run eAG, BMI, MAP equations.
9. final_answer - Return the final answer text.

ALWAYS:
- Call tools to get real data when needed.
- Maintain patient context based on the provided patient_id.
- Keep responses concise unless the user asks for more detail.
"""

name2tool = {tool.name: tool for tool in ALL_TOOLS}

class CustomAgentExecuter:
    chat_history: list[BaseMessage]

    def __init__(self, max_iterations: int = 5):
        self.chat_history = []
        self.max_iterations = max_iterations
        
        # Load API key with dynamic dotenv fallback loading
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key or len(api_key.strip()) == 0:
            try:
                from django.conf import settings
                env_file = os.path.join(str(settings.BASE_DIR), '.env')
                if os.path.exists(env_file):
                    with open(env_file, 'r') as f:
                        lines = f.readlines()
                    for line in lines:
                        if line.strip().startswith("OPENAI_API_KEY="):
                            parsed_key = line.split("=", 1)[1].strip().strip('"').strip("'")
                            if parsed_key:
                                api_key = parsed_key
                                os.environ["OPENAI_API_KEY"] = parsed_key
            except Exception:
                pass
                
        if not api_key or len(api_key.strip()) == 0:
            raise ValueError(
                "OPENAI_API_KEY not found in environment."
            )
            
        llm_openai = ChatOpenAI(
            model="gpt-4o",
            temperature=0,
            api_key=api_key,
        )
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", SYSTEM_MESSAGE),
            MessagesPlaceholder("chat_history", optional=True),
            ("human", "{input}"),
            MessagesPlaceholder("agent_scratchpad"),
        ])
        
        self.agent = ({
            "input": lambda x: x["input"],
            "chat_history": lambda x: x["chat_history"],
            "agent_scratchpad": lambda x: x["agent_scratchpad"]
        }
        | prompt
        | llm_openai.bind_tools(ALL_TOOLS, tool_choice="auto")
        )

    def invoke(self, query: str, patient_id: str) -> dict:
        agent_scratchpad = []
        count = 0
        steps = []
        final_answer_text = None
        
        # Pass both patient context and doctor query
        formatted_input = f"Active Patient ID: {patient_id}\nDoctor Query: {query}"
        
        while count < self.max_iterations:
            toolcall = self.agent.invoke({
                "input": formatted_input,
                "chat_history": self.chat_history,
                "agent_scratchpad": agent_scratchpad
            })

            agent_scratchpad.append(toolcall)
            
            if not toolcall.tool_calls:
                final_answer_text = toolcall.content
                break

            # Execute all tool calls returned in the assistant message
            has_final_answer = False
            for tc in toolcall.tool_calls:
                tc_name = tc["name"]
                tc_args = tc["args"]
                tc_id = tc["id"]
                
                # Inject active patient ID if patient_id arg is expected but empty/missing
                if "patient_id" in tc_args and not tc_args["patient_id"]:
                    tc_args["patient_id"] = patient_id

                tc_obs = name2tool[tc_name].invoke(tc_args)

                tc_exec = ToolMessage(
                    content=f"{tc_obs}",
                    tool_call_id=tc_id
                )
                agent_scratchpad.append(tc_exec)

                print(f"{count}: {tc_name}({tc_args})")
                
                steps.append({
                    "tool": tc_name,
                    "tool_input": tc_args,
                    "observation": tc_obs,
                })

                if tc_name == "final_answer":
                    has_final_answer = True
                    try:
                        final_answer_dict = json.loads(tc_obs)
                        final_answer_text = final_answer_dict.get("answer", tc_obs)
                    except:
                        final_answer_text = tc_obs
            
            if has_final_answer:
                break
                
            count += 1
            
        if final_answer_text is None:
            final_answer_text = toolcall.content.strip() if toolcall.content else "I reviewed the available clinical context, but I could not produce a final response. Please try a more specific question."
            
        self.chat_history.extend([
            HumanMessage(content=query),
            AIMessage(content=final_answer_text)
        ])

        return {"output": final_answer_text, "steps": steps}
