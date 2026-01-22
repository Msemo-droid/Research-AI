
import React, { useState, useEffect, useRef } from 'react';
import { ModuleType, ProjectState, Message, ResearchRole, Source, ChapterContent } from './types';
import { MODULES, RESEARCH_MODES } from './constants';
import { generateResponse, GeneratedResponse } from './services/geminiService';

const WORD_COUNT_OPTIONS = [300, 500, 700, 1000, 1500, 2000, 2500, 3000, 3500, 4000];

type AppView = 'dashboard' | 'writing' | 'chat' | 'onboarding' | 'setup';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>('onboarding');
  
  const initialState: ProjectState = {
    memory: {
      title: '', studyArea: '', respondents: '', department: '', objectives: [],
      variables: { independent: [], dependent: '' }, samplingMethod: '', onboardingStep: 0,
    },
    currentModule: ModuleType.CHAPTER_ONE,
    progress: 5,
    chapters: {},
    targetWordCounts: {
      [ModuleType.PRELIMINARY]: 300,
      [ModuleType.CHAPTER_ONE]: 1500,
      [ModuleType.CHAPTER_TWO]: 2500,
      [ModuleType.CHAPTER_THREE]: 2000,
      [ModuleType.CHAPTER_FOUR]: 2000,
      [ModuleType.CHAPTER_FIVE]: 1500,
    },
    activeRole: 'Writer',
    messages: []
  };

  const [state, setState] = useState<ProjectState>(initialState);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSidekickOpen, setIsSidekickOpen] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [state.messages]);

  const handleSend = async (overrideInput?: string) => {
    const textToSend = overrideInput || input;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = { role: 'user', content: textToSend, timestamp: Date.now() };
    const updatedMessages = [...state.messages, userMsg];
    setState(prev => ({ ...prev, messages: updatedMessages }));
    setInput('');
    setIsLoading(true);

    try {
      const response: GeneratedResponse = await generateResponse({ ...state, messages: updatedMessages }, textToSend);
      let role = state.activeRole;
      if (response.detectedRole && RESEARCH_MODES.some(m => m.id === response.detectedRole)) {
        role = response.detectedRole as ResearchRole;
      }
      setState(prev => ({
        ...prev, activeRole: role,
        messages: [...prev.messages, { 
          role: 'assistant', 
          roleType: role, 
          content: response.text, 
          sources: response.sources,
          timestamp: Date.now() 
        }]
      }));
    } catch (e) { console.error(e); } finally { setIsLoading(false); }
  };

  const jumpToModule = (moduleId: ModuleType) => {
    setState(prev => ({ ...prev, currentModule: moduleId }));
    setView('writing');
  };

  const generateDraft = async (isRegenerate = false) => {
    setIsLoading(true);
    const targetCount = state.targetWordCounts[state.currentModule] || 500;
    try {
      const prompt = `STRICT WORD COUNT: Generate exactly ${targetCount} words for this section. Expand deeply. 
      CRITICAL: Use REAL research from Google Search tool. Cite real researchers. 
      Every in-text citation must have a matching APA 7th entry in the mandatory "References" section at the end.
      Use double newlines between paragraphs. No stars.`;
      
      const response: GeneratedResponse = await generateResponse({ ...state }, prompt, true);
      setState(prev => ({
        ...prev,
        chapters: { ...prev.chapters, [prev.currentModule]: { content: response.text, sources: response.sources } },
        progress: Math.min(prev.progress + 15, 100)
      }));
    } catch (e) { console.error(e); } finally { setIsLoading(false); }
  };

  const exportToDoc = (moduleId?: ModuleType) => {
    const projectTitle = state.memory.title || "Research_Report";
    const fileName = moduleId ? `${moduleId}_Draft.doc` : `${projectTitle.replace(/\s+/g, '_')}_Full_Project.doc`;
    
    const cleanParagraphs = (text: string) => {
      let isReferencesSection = false;
      return text.split(/\n\n+/).filter(l => l.trim()).map(para => {
        const trimmed = para.trim();
        
        // Handle References heading specifically
        if (trimmed.toUpperCase() === "REFERENCES") {
          isReferencesSection = true;
          return `<h2 style="text-align: center; font-size: 14pt; font-weight: bold; margin-top: 36pt; margin-bottom: 18pt; text-transform: uppercase;">References</h2>`;
        }

        // Handle normal headings
        if (/^\d+(\.\d+)+/.test(trimmed) || (trimmed.toUpperCase() === trimmed && trimmed.length < 100)) {
          return `<p style="font-weight: bold; font-size: 14pt; margin-top: 24pt; margin-bottom: 12pt; text-align: left; text-transform: uppercase;">${trimmed}</p>`;
        }

        // References formatting (hanging indent)
        if (isReferencesSection) {
          return `<p style="text-align: left; margin-bottom: 12pt; line-height: 1.5; font-size: 12pt; margin-left: 0.5in; text-indent: -0.5in;">${trimmed}</p>`;
        }

        // Normal paragraph with justify and indent
        return `<p style="text-align: justify; margin-bottom: 18pt; line-height: 1.5; font-size: 12pt; text-indent: 0.5in;">${trimmed}</p>`;
      }).join('');
    };

    let bodyContent = "";
    if (moduleId) {
      const chapter = state.chapters[moduleId];
      const content = chapter?.content || "No content generated yet.";
      bodyContent = `
        <h1 style="text-align: center; text-transform: uppercase; font-size: 16pt; font-weight: bold; margin-bottom: 36pt;">${MODULES.find(m => m.id === moduleId)?.label}</h1>
        ${cleanParagraphs(content)}
      `;
    } else {
      bodyContent = MODULES.map(m => {
        const chapter = state.chapters[m.id as ModuleType];
        if (!chapter) return "";
        return `
          <div style="page-break-after: always; padding-bottom: 1in;">
            <h1 style="text-align: center; text-transform: uppercase; font-size: 16pt; font-weight: bold; margin-top: 0.5in; margin-bottom: 36pt;">${m.label}</h1>
            ${cleanParagraphs(chapter.content)}
          </div>
        `;
      }).join('');
      if (!bodyContent.trim()) { alert("Please generate some chapters first!"); return; }
    }

    const docTemplate = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <style>
          @page { size: 8.5in 11in; margin: 1in; mso-header-margin: .5in; mso-footer-margin: .5in; }
          body { font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.5; color: black; background: white; }
          p { margin: 0; }
        </style>
      </head>
      <body>
        ${bodyContent}
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', docTemplate], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (view === 'onboarding') {
    return (
      <div className="h-screen flex items-center justify-center p-8 bg-white">
        <div className="max-w-3xl text-center">
          <div className="w-24 h-24 bg-indigo-600 rounded-[2rem] flex items-center justify-center text-white text-4xl mx-auto mb-8 shadow-xl">🎓</div>
          <h1 className="text-5xl font-black text-slate-900 mb-6 tracking-tight">Research AI</h1>
          <p className="text-xl text-slate-500 mb-12 leading-relaxed">Your professional academic writing partner, finding real research evidence for your degree.</p>
          <div className="flex gap-4 justify-center">
            <button onClick={() => setView('setup')} className="px-10 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg active:scale-95">Start Research</button>
            <button onClick={() => setView('dashboard')} className="px-10 py-5 bg-slate-50 text-slate-600 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-100 transition-all active:scale-95">Open Hub</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FDFDFE] text-slate-900 font-sans">
      <aside className={`transition-all duration-300 border-r border-slate-100 bg-white flex flex-col ${isSidebarOpen ? 'w-[280px]' : 'w-0 overflow-hidden'}`}>
        <div className="p-8 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0">🎓</div>
          <h1 className="text-xl font-black tracking-tighter uppercase">Research AI</h1>
        </div>
        <nav className="flex-1 overflow-y-auto px-4 space-y-1 py-6 no-scrollbar">
          <p className="px-4 py-2 text-[10px] font-black text-slate-300 uppercase tracking-widest">Main Rooms</p>
          <NavItem isActive={view === 'dashboard'} onClick={() => setView('dashboard')} icon="🏠" label="Research Hub" />
          <NavItem isActive={view === 'writing'} onClick={() => setView('writing')} icon="✍️" label="Writing Room" />
          <NavItem isActive={view === 'chat'} onClick={() => setView('chat')} icon="💬" label="Discussion Area" />
          <p className="px-4 py-2 text-[10px] font-black text-slate-300 uppercase tracking-widest mt-8">Chapters</p>
          {MODULES.map(m => (
            <button key={m.id} onClick={() => jumpToModule(m.id)} className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-4 transition-all mb-1 ${state.currentModule === m.id && view === 'writing' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}>
              <span className="text-lg">{m.icon}</span>
              <span className="text-[13px] font-bold">{m.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
        <header className="h-20 bg-white border-b border-slate-100 flex items-center justify-between px-10 shrink-0">
          <div className="flex items-center gap-6">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-slate-100 rounded-xl transition-all">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16M4 18h7" /></svg>
            </button>
            <h2 className="text-lg font-black text-slate-900 tracking-tight capitalize">{view} Area</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="px-4 py-2 bg-indigo-50 rounded-full flex items-center gap-3 border border-indigo-100">
              <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Progress</span>
              <div className="w-24 h-1.5 bg-indigo-200 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-600 transition-all duration-1000" style={{ width: `${state.progress}%` }}></div>
              </div>
            </div>
            {view === 'writing' && (
              <button onClick={() => setIsSidekickOpen(!isSidekickOpen)} className={`p-3 rounded-xl border transition-all shadow-sm ${isSidekickOpen ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-400 border-slate-200'}`}>💬</button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          {view === 'dashboard' && <DashboardRoom state={state} jumpToModule={jumpToModule} exportFull={() => exportToDoc()} />}
          {view === 'chat' && <ChatRoom state={state} isLoading={isLoading} input={input} setInput={setInput} handleSend={handleSend} setState={setState} scrollRef={scrollRef} />}
          {view === 'setup' && <ChatRoom state={state} isLoading={isLoading} input={input} setInput={setInput} handleSend={handleSend} setState={setState} scrollRef={scrollRef} isSetup={true} onFinish={() => setView('dashboard')} />}
          {view === 'writing' && (
            <div className="flex h-full">
              <WritingRoom state={state} isLoading={isLoading} generateDraft={generateDraft} exportCurrent={() => exportToDoc(state.currentModule)} exportWhole={() => exportToDoc()} setState={setState} />
              {isSidekickOpen && <SidekickPanel state={state} isLoading={isLoading} input={input} setInput={setInput} handleSend={handleSend} scrollRef={scrollRef} />}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

const WritingRoom: React.FC<{ state: ProjectState, isLoading: boolean, generateDraft: () => void, exportCurrent: () => void, exportWhole: () => void, setState: any }> = ({ state, isLoading, generateDraft, exportCurrent, exportWhole, setState }) => {
  const chapter = state.chapters[state.currentModule];
  const count = chapter ? chapter.content.trim().split(/\s+/).length : 0;
  const target = state.targetWordCounts[state.currentModule] || 500;

  return (
    <div className="flex-1 overflow-y-auto p-12 bg-slate-50/50 no-scrollbar">
      <div className="max-w-[900px] mx-auto bg-white min-h-[1100px] rounded-[3rem] shadow-2xl border border-slate-100 p-24 relative overflow-hidden group">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        
        <div className="absolute top-8 right-8 flex flex-col gap-3 z-10">
          <button onClick={exportCurrent} className="px-6 py-3 bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-100 rounded-xl text-[11px] font-black uppercase transition-all shadow-sm">Export Chapter (.doc)</button>
          <button onClick={exportWhole} className="px-6 py-3 bg-slate-900 text-white hover:bg-indigo-600 rounded-xl text-[11px] font-black uppercase transition-all shadow-lg">Export Whole Project (.doc)</button>
        </div>

        <div className="mb-16 text-center">
          <h1 className="text-5xl font-black text-slate-900 mb-8 uppercase tracking-tighter leading-tight">{MODULES.find(m => m.id === state.currentModule)?.label}</h1>
          <div className="flex justify-center gap-12">
            <div className="text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Written Words</p>
              <p className="text-3xl font-black text-slate-900">{count.toLocaleString()}</p>
            </div>
            <div className="w-[1px] h-12 bg-slate-100"></div>
            <div className="text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Target Goal</p>
              <p className="text-3xl font-black text-indigo-600">{target.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {chapter ? (
          <>
            <div className="text-[19px] leading-[2.3] font-serif text-slate-800 text-justify selection:bg-indigo-100 px-2 animate-slide-up">
              {chapter.content.split(/\n\n+/).map((para, i) => {
                const trimmed = para.trim();
                // Special rendering for the references section in the writing room
                if (trimmed.toUpperCase() === "REFERENCES") {
                  return <h2 key={i} className="text-center font-black text-2xl mt-16 mb-8 text-slate-900 uppercase tracking-wider">References</h2>;
                }
                return <p key={i} className="mb-10">{para}</p>;
              })}
            </div>
            
            {chapter.sources.length > 0 && (
              <div className="mt-20 pt-10 border-t border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
                  <span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse"></span> Grounding Sources (Search Results)
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  {chapter.sources.map((source, idx) => (
                    <a key={idx} href={source.url} target="_blank" rel="noopener noreferrer" className="p-5 bg-slate-50 rounded-2xl border border-slate-100 hover:border-indigo-200 hover:bg-white transition-all group flex items-start gap-4">
                      <div className="w-8 h-8 bg-white rounded-lg border border-slate-200 flex items-center justify-center shrink-0 group-hover:text-indigo-600">📄</div>
                      <div>
                        <p className="text-[13px] font-bold text-slate-800 mb-1 group-hover:text-indigo-600">{source.title}</p>
                        <p className="text-[11px] text-slate-400 truncate max-w-[500px]">{source.url}</p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="h-[500px] flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center text-3xl mb-8 animate-bounce">🖋️</div>
            <p className="text-slate-400 mb-10 max-w-sm text-lg">Your academic mentor is ready to research and draft this chapter with real APA citations and a matching bibliography.</p>
            <button onClick={generateDraft} disabled={isLoading} className="px-12 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase shadow-2xl hover:bg-indigo-700 transition-all active:scale-95 disabled:bg-slate-300">
              {isLoading ? 'Researching Real Papers...' : 'Generate Chapter Draft'}
            </button>
          </div>
        )}

        <div className="mt-20 flex flex-wrap justify-center gap-2 border-t border-slate-50 pt-12">
          <p className="w-full text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.4em] mb-6">Select Precision Word Goal</p>
          {WORD_COUNT_OPTIONS.map(c => (
            <button key={c} onClick={() => setState((s:any)=>({...s, targetWordCounts: {...s.targetWordCounts, [s.currentModule]: c}}))} className={`px-5 py-3 rounded-xl text-xs font-black transition-all ${state.targetWordCounts[state.currentModule] === c ? 'bg-slate-900 text-white shadow-xl' : 'bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-900'}`}>{c.toLocaleString()} words</button>
          ))}
        </div>
      </div>
    </div>
  );
};

const DashboardRoom: React.FC<{ state: ProjectState, jumpToModule: any, exportFull: any }> = ({ state, jumpToModule, exportFull }) => (
  <div className="h-full overflow-y-auto p-12 max-w-6xl mx-auto no-scrollbar">
    <div className="flex items-center justify-between mb-12">
      <h1 className="text-4xl font-black text-slate-900 tracking-tight">Research Hub</h1>
      <button onClick={exportFull} className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-indigo-600 transition-all active:scale-95">Download Full Research (.doc)</button>
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
      <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-sm transition-transform hover:-translate-y-1">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Currently Focused On</p>
        <p className="text-2xl font-black text-slate-900 leading-tight">{MODULES.find(m => m.id === state.currentModule)?.label}</p>
      </div>
      <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-sm transition-transform hover:-translate-y-1">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Overall Completion</p>
        <p className="text-2xl font-black text-slate-900">{Object.keys(state.chapters).length} / {MODULES.length} Chapters</p>
      </div>
      <div className="bg-indigo-600 p-10 rounded-[2.5rem] text-left shadow-2xl transition-transform hover:-translate-y-1">
        <p className="text-[10px] font-black text-indigo-200 uppercase tracking-widest mb-3">Project Status</p>
        <p className="text-2xl font-black text-white">{state.progress > 80 ? 'Final Review Phase' : 'Active Writing'}</p>
      </div>
    </div>

    <div className="bg-white rounded-[3rem] p-12 border border-slate-100 shadow-sm">
      <h3 className="text-xl font-black text-slate-900 mb-10 flex items-center gap-4"><span className="w-2 h-8 bg-indigo-600 rounded-full"></span> Research Architecture</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {MODULES.map(m => (
          <div key={m.id} className="flex items-center justify-between p-6 bg-slate-50/50 rounded-[2rem] group cursor-pointer hover:bg-white hover:shadow-xl hover:ring-1 hover:ring-slate-100 transition-all" onClick={() => jumpToModule(m.id)}>
            <div className="flex items-center gap-6">
              <span className="text-2xl group-hover:scale-110 transition-transform">{m.icon}</span>
              <span className="font-bold text-slate-800 text-[15px]">{m.label}</span>
            </div>
            <div className="flex items-center gap-3">
              {state.chapters[m.id as ModuleType] && (
                <span className="text-xs font-black text-indigo-500 uppercase tracking-widest">Drafted</span>
              )}
              <div className={`w-3 h-3 rounded-full ${state.chapters[m.id as ModuleType] ? 'bg-indigo-500 shadow-[0_0_10px_rgba(79,70,229,0.5)]' : 'bg-slate-200'}`}></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const ChatRoom: React.FC<{ state: ProjectState, isLoading: boolean, input: string, setInput: any, handleSend: any, scrollRef: any, isSetup?: boolean, onFinish?: any, setState: any }> = ({ state, isLoading, input, setInput, handleSend, scrollRef, isSetup, onFinish, setState }) => (
  <div className="h-full flex flex-col bg-white">
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-12 space-y-8 bg-slate-50/30 no-scrollbar">
      {state.messages.length === 0 && (
        <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-3xl mb-6">💬</div>
          <p className="text-lg font-medium text-slate-500">Ask your research tutor anything about your project.</p>
        </div>
      )}
      {state.messages.map((m, i) => (
        <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} animate-slide-up`}>
          <div className={`max-w-[75%] p-8 rounded-[2.5rem] text-[17px] shadow-sm leading-relaxed ${m.role === 'user' ? 'bg-slate-900 text-white rounded-tr-none' : 'bg-white border border-slate-100 text-slate-800 rounded-tl-none'}`}>
            {m.content}
            {m.sources && m.sources.length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-100 space-y-2">
                <p className="text-[10px] font-black uppercase text-indigo-400">Sources</p>
                {m.sources.map((s, idx) => (
                  <a key={idx} href={s.url} target="_blank" rel="noopener noreferrer" className="block text-[12px] text-indigo-500 underline truncate">{s.title}</a>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
      {isLoading && <div className="p-8 bg-white border border-slate-100 rounded-[2.5rem] inline-block animate-pulse text-slate-400 font-black uppercase text-[10px] tracking-widest">Generating Insight...</div>}
    </div>
    <div className="p-10 bg-white border-t border-slate-50 flex gap-4 max-w-5xl mx-auto w-full sticky bottom-0">
      <input type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} placeholder="Ask a question or provide instruction..." className="flex-1 p-6 bg-slate-50 border-none rounded-[2rem] focus:ring-4 focus:ring-indigo-100 transition-all text-lg shadow-inner placeholder:text-slate-300" />
      <button onClick={() => handleSend()} disabled={isLoading || !input.trim()} className="w-20 bg-indigo-600 text-white rounded-[1.8rem] flex items-center justify-center shadow-2xl active:scale-90 hover:bg-indigo-700 transition-all disabled:bg-slate-200">
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
      </button>
      {isSetup && <button onClick={onFinish} className="px-10 py-5 bg-indigo-600 text-white rounded-[1.8rem] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-xl transition-all active:scale-95">Go to Hub</button>}
    </div>
  </div>
);

const SidekickPanel: React.FC<{ state: ProjectState, isLoading: boolean, input: string, setInput: any, handleSend: any, scrollRef: any }> = ({ state, isLoading, input, setInput, handleSend, scrollRef }) => (
  <aside className="w-[400px] bg-white border-l border-slate-100 flex flex-col shadow-2xl z-20">
    <div className="p-8 border-b border-slate-50 flex items-center gap-4 bg-white/50 backdrop-blur-sm sticky top-0"><div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white text-xl">🤖</div><div><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Writing Assistant</p><p className="text-xs font-bold text-slate-900">Active Mode: {state.activeRole}</p></div></div>
    <div className="flex-1 overflow-y-auto p-8 space-y-6 no-scrollbar bg-slate-50/20">
      {state.messages.slice(-6).map((m, i) => (
        <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} animate-slide-up`}><div className={`p-6 rounded-[1.8rem] text-[13px] leading-relaxed shadow-sm ${m.role === 'user' ? 'bg-slate-900 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-600 rounded-tl-none'}`}>
          {m.content}
          {m.sources && m.sources.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
              {m.sources.slice(0,2).map((s, idx) => (
                <a key={idx} href={s.url} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-indigo-500 underline truncate">{s.title}</a>
              ))}
            </div>
          )}
        </div></div>
      ))}
      {isLoading && <div className="flex justify-start"><div className="bg-white border border-slate-100 px-6 py-3 rounded-full animate-pulse text-[10px] font-black uppercase text-indigo-400">Researching...</div></div>}
    </div>
    <div className="p-8 border-t border-slate-50 bg-white sticky bottom-0">
      <div className="relative group">
        <input type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} placeholder="Ask to edit specific parts..." className="w-full pl-6 pr-14 py-5 bg-slate-50 border-none rounded-[1.5rem] text-[13px] focus:ring-4 focus:ring-indigo-100 transition-all shadow-inner" />
        <button onClick={() => handleSend()} className="absolute right-2 top-2 bottom-2 w-11 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-indigo-600 transition-all active:scale-90 shadow-lg"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg></button>
      </div>
    </div>
  </aside>
);

const NavItem: React.FC<{ isActive: boolean, onClick: any, icon: string, label: string }> = ({ isActive, onClick, icon, label }) => (
  <button onClick={onClick} className={`w-full text-left px-4 py-4 rounded-2xl flex items-center gap-4 transition-all mb-1 ${isActive ? 'bg-indigo-50 text-indigo-700 font-black' : 'text-slate-500 hover:bg-slate-50'}`}>
    <span className="text-xl shrink-0">{icon}</span><span className="text-[13px] font-bold truncate">{label}</span>
  </button>
);

export default App;