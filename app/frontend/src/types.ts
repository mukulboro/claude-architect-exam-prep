export interface Scenario { id: string; name: string }
export interface GlossaryTerm {
  term: string; kind: 'technical' | 'stem-lingo' | string; simple: string; exam_phrase?: string; example?: string
  task_statements?: string[]; confusable_with?: string | string[] | null
}
export interface Option { key: string; text: string }
export interface Question {
  id: string; source?: string; scenario: string; domain: number; task_statement: string
  type: 'single' | 'multi'; select_count?: number; stem: string; options: Option[]
  difficulty: number; tags?: string[]; style?: string[]; doc_refs?: string[]
  // present only in feedback/report
  answer_keys?: string[]; explanation?: string; explanation_simple?: string | null; why_others_wrong?: Record<string, string>
}
export interface AnswerResult {
  correct: boolean; answer_keys: string[]; explanation: string; explanation_simple?: string | null
  why_others_wrong: Record<string, string>; doc_refs?: string[]; tags?: string[]
}
export type Status = 'not_started' | 'studying' | 'solid'
export interface SyllabusTask {
  id: string; title: string; status: Status; last_reviewed: string | null
  question_count: number; accuracy: number | null; has_note: boolean
}
export interface SyllabusDomain { id: number; name: string; weight: number; tasks: SyllabusTask[] }
export interface PlanItem {
  id: string | number; type: string; task?: string; label: string; target_count: number; done: boolean
}
export interface Dashboard {
  days_to_exam: number | null; exam_date: string | null
  readiness: { score: number; basis?: string; target: number }
  domains: { domain: number; name: string; weight: number; accuracy: number | null; answered: number; target_share?: number }[]
  weakest_tasks: { task: string; title: string; accuracy: number | null; answered: number }[]
  streak_days: number
  today: { questions_done: number; plan_items: PlanItem[] | number }
  mock_history: { id: string | number; date: string; raw_pct: number }[]
}
export interface MockState {
  answers: Record<string, string[]>; flags: string[]; times: Record<string, number>
  confidence: Record<string, number>; current: number; remaining_ms?: number
}
export interface MockData {
  mock_id?: string | number; id?: string | number; mode?: 'standard' | 'medium' | 'hard'; status?: string; scenarios: Scenario[]
  duration_ms: number; remaining_ms: number; items: Question[]; state?: Partial<MockState> | null
}
export interface Breakdown { domain?: number; scenario?: string; name?: string; correct: number; total: number; pct: number }
export interface Report {
  raw_correct: number; total: number; raw_pct: number; scaled: number; pass: boolean; pass_line: number; note: string
  per_domain: Breakdown[]; per_scenario: Breakdown[]; time_total_ms: number; time_avg_ms: number
  slowest?: { question_id?: string; id?: string; time_ms: number }[]
  misses: { question: Question; selected: string[]; time_ms: number; confidence: number | null }[]
  flagged_count: number; scenarios?: Scenario[]
}
export interface Flashcard { id: string; task_statement: string; front: string; back: string; tags?: string[] }
export interface LabStep { id: string; text: string; hint?: string; snippet?: string; done?: boolean }
export interface Lab {
  id: string; title: string; domains?: number[]; objective: string; optional_cost_note?: string; steps: LabStep[]
}
export interface WeakQ { id: string; task_statement: string; stem: string; reason: string; scenario: string; difficulty: number }
export interface WeakC { id: string; task_statement: string; front: string; reason: string }
export interface Weak { questions: string[]; flashcards: string[]; reasons: Record<string, string>; question_items: WeakQ[]; flashcard_items: WeakC[] }
export interface MockRow {
  id: number | string; mode?: 'standard' | 'medium' | 'hard'; started_at: string; finished_at: string | null; status: string
  score: number | null; raw_pct: number | null; answered: number; total: number
}
