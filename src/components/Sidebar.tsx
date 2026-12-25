import { AllProjectsLink } from './AllProjectsLink';
import {
  Award,
  Building2,
  Calendar,
  DollarSign,
  Globe,
  Handshake,
  LayoutDashboard,
  Mail,
  ShieldAlert,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { OfficeTab } from '../types/game';

interface NavItem {
  id: OfficeTab;
  label: string;
  icon: ComponentType<{ size?: number }>;
  section: 'front-office' | 'football' | 'external';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'front-office' },
  { id: 'inbox', label: 'Inbox', icon: Mail, section: 'front-office' },
  { id: 'finances', label: 'Budget & Finance', icon: DollarSign, section: 'front-office' },
  { id: 'legacy', label: 'Legacy', icon: Award, section: 'front-office' },
  { id: 'coaching', label: 'Coaching Staff', icon: Users, section: 'football' },
  { id: 'recruiting', label: 'Recruiting', icon: UserPlus, section: 'football' },
  { id: 'nil', label: 'NIL & Rev Share', icon: Trophy, section: 'football' },
  { id: 'schedule', label: 'Schedule', icon: Calendar, section: 'football' },
  { id: 'facilities', label: 'Facilities', icon: Building2, section: 'football' },
  { id: 'conference', label: 'Conference', icon: Globe, section: 'external' },
  { id: 'boosters', label: 'Boosters & Media', icon: Handshake, section: 'external' },
  { id: 'compliance', label: 'Compliance', icon: ShieldAlert, section: 'external' },
];

interface SidebarProps {
  activeTab: OfficeTab;
  unreadCount: number;
  open: boolean;
  onSelect: (tab: OfficeTab) => void;
}

export function Sidebar({ activeTab, unreadCount, open, onSelect }: SidebarProps) {
  const renderGroup = (section: NavItem['section'], label: string) => (
    <>
      <div className="nav-section-label">{label}</div>
      {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item${activeTab === item.id ? ' active' : ''}`}
            onClick={() => onSelect(item.id)}
          >
            <Icon size={16} />
            <span>{item.label}</span>
            {item.id === 'inbox' && unreadCount > 0 && (
              <span className="badge">{unreadCount}</span>
            )}
          </button>
        );
      })}
    </>
  );

  return (
    <aside id="office-menu" className={`sidebar${open ? ' open' : ''}`}>
      <AllProjectsLink />
      <div className="brand">
        <div className="brand-mark">AD</div>
        <div>
          <div className="brand-title">CFB AD Sim</div>
          <div className="brand-sub">Executive Office</div>
        </div>
      </div>

      {renderGroup('front-office', 'Front Office')}
      {renderGroup('football', 'Program Ops')}
      {renderGroup('external', 'Governance')}

      <div className="sidebar-footer">v0.1.0 &middot; Foundation Build</div>
    </aside>
  );
}
