import {
  ActivityIcon,
  BookIcon,
  BriefcaseIcon,
  ChartIcon,
  ClipboardCheckIcon,
  HomeIcon,
  LayersIcon,
  MailIcon,
  Pages,
  RunPanel,
  SettingsIcon,
  StatusDot,
  useApprovals,
  UsersIcon,
  type PageEntry,
} from '@dashagent/dashboard';
import { SheetsProvider } from './components/Sheets';
import { useProfile } from './lib/data';
import { Accounts } from './pages/Accounts';
import { Activity } from './pages/Activity';
import { Leads } from './pages/Leads';
import { Outreach } from './pages/Outreach';
import { Pipeline } from './pages/Pipeline';
import { Playbook } from './pages/Playbook';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Tasks } from './pages/Tasks';
import { Today } from './pages/Today';

/** The stages of each run, in the desk's words, as the run panel shows them. */
const LABELS: Record<string, string> = {
  prospector: 'Finding leads',
  researcher: 'Researching',
  writer: 'Writing the emails',
  analyst: 'Analysing',
  'import-leads': 'Importing the list',
  'enrich-leads': 'Reading company websites',
  'find-duplicates': 'Looking for duplicates',
  'merge-duplicates': 'Merging duplicates',
  'check-voice': 'Checking the voice',
  'send-email': 'Sending',
  'find-email': 'Looking up the email',
  'check-pipeline': 'Checking the pipeline',
  'load-samples': 'Adding sample data',
  'clear-samples': 'Removing sample data',
  'export-csv': 'Exporting',
};

export default function App() {
  const { profile } = useProfile();
  const approvals = useApprovals().data ?? [];
  const waitingKinds = new Set(approvals.flatMap((item) => (item.type === 'gate' ? [item.gate.spec.kind] : [])));
  const otherWaiting = approvals.some((item) => item.type !== 'gate' || !['send', 'money', 'delete'].includes(item.gate.spec.kind));
  const dot = <StatusDot tone="waiting" />;

  const pages: PageEntry[] = [
    { id: 'today', title: 'Today', icon: <HomeIcon />, content: <Today /> },
    { id: 'leads', title: 'Leads', icon: <UsersIcon />, content: <Leads />, badge: waitingKinds.has('money') ? dot : undefined },
    { id: 'outreach', title: 'Outreach', icon: <MailIcon />, content: <Outreach />, badge: waitingKinds.has('send') ? dot : undefined },
    { id: 'pipeline', title: 'Pipeline', icon: <LayersIcon />, content: <Pipeline /> },
    { id: 'accounts', title: 'Accounts', icon: <BriefcaseIcon />, content: <Accounts /> },
    { id: 'tasks', title: 'Tasks', icon: <ClipboardCheckIcon />, content: <Tasks /> },
    { id: 'reports', title: 'Reports', icon: <ChartIcon />, content: <Reports /> },
    { id: 'playbook', title: 'Playbook', icon: <BookIcon />, group: 'secondary', content: <Playbook /> },
    { id: 'settings', title: 'Settings', icon: <SettingsIcon />, group: 'secondary', content: <Settings />, badge: waitingKinds.has('delete') ? dot : undefined },
    { id: 'activity', title: 'Activity', icon: <ActivityIcon />, group: 'secondary', content: <Activity />, badge: otherWaiting ? dot : undefined },
  ];

  return (
    <SheetsProvider>
      <Pages layout="sidebar" header={{ title: 'Sales Desk', ...(profile?.company ? { subtitle: profile.company } : {}) }} pages={pages} />
      <RunPanel labels={LABELS} />
    </SheetsProvider>
  );
}
