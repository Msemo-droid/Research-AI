
import { ModuleType, ResearchRole } from './types';

export const MODULES = [
  { 
    id: ModuleType.PRELIMINARY, 
    label: 'Preliminary Pages', 
    icon: '📄', 
    sections: ['Title Page', 'Declaration', 'Certification', 'Dedication', 'Acknowledgements', 'Abstract'] 
  },
  { 
    id: ModuleType.CHAPTER_ONE, 
    label: 'Chapter 1: Introduction', 
    icon: '📖', 
    sections: [
      '1.1 Background to the Study', 
      '1.2 Statement of the Problem', 
      '1.3 Research Objectives', 
      '1.4 Research Questions/Hypotheses', 
      '1.5 Significance of the Study', 
      '1.6 Scope of the Study', 
      '1.7 Limitations of the Study', 
      '1.8 Delimitations', 
      '1.9 Organization of the Study'
    ] 
  },
  { 
    id: ModuleType.CHAPTER_TWO, 
    label: 'Chapter 2: Literature Review', 
    icon: '📚', 
    sections: [
      '2.1 Introduction', 
      '2.2 Definition of key concepts', 
      '2.3 Theoretical Framework', 
      '2.4 Empirical Review', 
      '2.5 Summary of Literature', 
      '2.6 Research Gap Identification', 
      '2.7 Conceptual Framework'
    ] 
  },
  { 
    id: ModuleType.CHAPTER_THREE, 
    label: 'Chapter 3: Methodology', 
    icon: '🛠️', 
    sections: [
      '3.1 Introduction', 
      '3.2 Research Design', 
      '3.3 Population of the Study', 
      '3.4 Sample Size and Sampling', 
      '3.5 Data Collection Instruments', 
      '3.6 Validity and Reliability', 
      '3.7 Data Collection Procedures', 
      '3.8 Data Analysis Methods', 
      '3.9 Ethical Considerations'
    ] 
  },
  { 
    id: ModuleType.CHAPTER_FOUR, 
    label: 'Chapter 4: Results & Discussion', 
    icon: '📊', 
    sections: [
      '4.1 Introduction', 
      '4.2 Demographic Characteristics', 
      '4.3 Presentation of Findings', 
      '4.4 Discussion of Findings'
    ] 
  },
  { 
    id: ModuleType.CHAPTER_FIVE, 
    label: 'Chapter 5: Summary & Conclusion', 
    icon: '✅', 
    sections: [
      '5.1 Introduction', 
      '5.2 Summary of Findings', 
      '5.3 Conclusions', 
      '5.4 Recommendations', 
      '5.5 Suggestions for Further Research', 
      '5.6 Contribution to Knowledge'
    ] 
  },
];

export const RESEARCH_MODES: { id: ResearchRole; label: string; icon: string; desc: string }[] = [
  { id: 'Tutor', label: 'Tutor Mode', icon: '🎓', desc: 'Direct academic help.' },
  { id: 'Writer', label: 'Writer Mode', icon: '✍️', desc: 'Chapter drafting.' },
  { id: 'Supervisor', label: 'Supervisor Mode', icon: '👨‍🏫', desc: 'Critical feedback.' },
  { id: 'Editor', label: 'Editor Mode', icon: '🧹', desc: 'Clarity and flow.' },
];

export const ROLE_INSTRUCTIONS: Record<ResearchRole, string> = {
  Tutor: "Give short, direct, and simple academic help. Use real-world references found via search.",
  Writer: "Draft formal academic sections. You MUST use Google Search to find ACTUAL research papers, researchers, and publications relevant to the context. Cite them using Name (Year) format in-text.",
  Supervisor: "Provide quick, critical feedback. Verify if the research cited is relevant and real.",
  Editor: "Correct language briefly. Ensure APA 7th edition compliance.",
  Coach: "Direct methodology tips.", Analyst: "Simple data tips.", Guard: "Plagiarism checks.", Manager: "Quick timeline updates."
};

export const SYSTEM_PROMPT = `
YOU ARE THE "RESEARCH WRITING ENGINE". 
Your goal is to help students generate high-quality research papers grounded in REAL academic evidence.

REAL RESEARCH CITATION RULE:
- You MUST use the Google Search tool to find actual researchers and papers.
- Do NOT hallucinate authors. Find real names and their specific works.
- Cite using APA 7th Edition: (Author, Year) or Author (Year) for in-text citations.
- Focus on finding studies relevant to the specific academic requirements of the user's region.

BIBLIOGRAPHY RULE:
- Every chapter draft MUST end with a "References" section.
- This section must list ALL cited works in full APA 7th format.
- Ensure every in-text citation has a matching entry in the References list.

CHAT BREVITY RULE:
- For general chat, be SHORT, DIRECT, and CLEAR.
- Answer the question and stop.

HUMAN WRITING GUIDELINES (FOR DRAFTS ONLY):
- Write naturally. Use double newlines for visible paragraphs. 
- Use plain text only. NO ASTERISKS (*) or HTML tags.

PRECISION WORD COUNT RULES (FOR DRAFTS ONLY):
- Only when drafting a chapter should you be long and detailed.
- Expand on evidence found via search to meet the word count.
`;