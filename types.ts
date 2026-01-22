
export enum ModuleType {
  ONBOARDING = 'ONBOARDING',
  PRELIMINARY = 'PRELIMINARY',
  TOPIC_ENGINE = 'TOPIC_ENGINE',
  CHAPTER_ONE = 'CHAPTER_ONE',
  CHAPTER_TWO = 'CHAPTER_TWO',
  CHAPTER_THREE = 'CHAPTER_THREE',
  QUESTIONNAIRE_BUILDER = 'QUESTIONNAIRE_BUILDER',
  DATA_ANALYSIS = 'DATA_ANALYSIS',
  CHAPTER_FOUR = 'CHAPTER_FOUR',
  CHAPTER_FIVE = 'CHAPTER_FIVE',
  FINAL_REVIEW = 'FINAL_REVIEW'
}

export type ResearchRole = 
  | 'Tutor' 
  | 'Writer' 
  | 'Supervisor' 
  | 'Editor' 
  | 'Coach' 
  | 'Analyst' 
  | 'Guard' 
  | 'Manager';

export interface ProjectMemory {
  title: string;
  studyArea: string;
  respondents: string;
  department: string;
  objectives: string[];
  variables: {
    independent: string[];
    dependent: string;
  };
  samplingMethod: string;
  onboardingStep: number;
}

export interface Source {
  title: string;
  url: string;
}

export interface ChapterContent {
  content: string;
  sources: Source[];
}

export interface ProjectState {
  memory: ProjectMemory;
  currentModule: ModuleType;
  progress: number;
  chapters: Partial<Record<ModuleType, ChapterContent>>;
  targetWordCounts: Partial<Record<ModuleType, number>>;
  messages: Message[];
  activeRole: ResearchRole;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  roleType?: ResearchRole;
  sources?: Source[];
}
