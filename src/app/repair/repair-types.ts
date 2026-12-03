// Shapes returned by GET /api/repair/:id (shared by the detail page, the technician job page
// and the shared repair components — B8a).
import { DayReason, MinRange } from '../shared/calendar-day';
import { TeamMember, TimelineEvent } from '../shared/repair';
import { WorkLog } from '../shared/work-log';
import { PartBody, PartLineView, RepairParts } from '../shared/repair-parts';

export interface Ref {
  id: number;
  name: string;
  employeeCode?: string;
}
export interface Code {
  id: number;
  code: string;
  name: string;
  status?: string;
}
export type Tech = { id: number; name: string; employeeCode: string };

export interface RepairDetail {
  id: number;
  photoIds?: number[]; // B19 — users on this request who have a photo (reporter / primary / team)
  code: string;
  status: string;
  impact: string;
  priority: string;
  stoppedAt: string;
  reportedAt: string;
  firstAssignedAt: string | null;
  lastDoneAt: string | null;
  closedAt: string | null;
  autoClosed: boolean; // closed by the 12 h job (B10) — shown on the print page (B26)
  updatedAt: string;
  machineId: number;
  detail: string | null;
  symptomOther: string | null;
  causeOther: string | null;
  actionOther: string | null;
  prevention: string | null;
  holdReason: string | null;
  reworkCount: number;
  actualComponentId: number | null;
  causeCodeId: number | null;
  actionCodeId: number | null;
  machine: { code: string; name: string };
  line: { code: string; name: string; status: string };
  department: { code: string; name: string; status: string } | null;
  reportedBy: Ref;
  closedBy: Ref | null;
  primaryTech: Ref | null;
  symptomCode: Code | null;
  causeCode: Code | null;
  actionCode: Code | null;
  reportedComponent: { name: string; componentTypeId?: number | null } | null;
  actualComponent: { name: string; componentTypeId?: number | null } | null;
  statusLogs: { id: number; fromStatus: string | null; toStatus: string; at: string; note: string | null; actor: Ref | null }[];
  attachments: { id: number; stage: string }[];
  downtime: { grossMin: number; netMin: number; deducted: { date: string; minutes: number; reason: DayReason; name: string | null; ranges?: MinRange[] }[]; isFinal: boolean; countsAsDowntime: boolean } | null;
  team: TeamMember[];
  manHourMin: number;
  myActiveWork: { requestId: number; code: string; startedAt: string } | null;
  // B9b (utils/repairTimeline): real-time segments, KPI row, one history incl. team events
  segments: { kind: string; from: string; to: string; minutes: number }[];
  timing: { responseMin: number | null; rounds: number; holdMin: number };
  timeline: TimelineEvent[];
  // B7c: every time block + whether I may shorten them (API: repair.assign)
  workLogs: WorkLog[];
  canEditLogs: boolean;
  allowedActions: string[];
  // B13b: used parts, every hold round, the done form's starting list; waitingParts = this hold round
  parts: RepairParts;
  waitingParts: PartLineView[];
}

// Output of the done form = the action body fields (OTHER already mapped to free text).
export interface DoneFields {
  actualComponentId: number | null;
  causeCodeId: number | null;
  causeOther: string | null;
  actionCodeId: number | null;
  actionOther: string | null;
  prevention: string;
  parts: PartBody[]; // B13b
}
