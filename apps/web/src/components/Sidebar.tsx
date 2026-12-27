import {
  Compass,
  LogOut,
  MessageSquarePlus,
  MessageSquare,
  Package,
  Settings,
  User,
} from 'lucide-react';
import { Logo } from './Logo';
import type { Conversation, UserProfile } from '../types';

export type AppView = 'chat' | 'explore' | 'orders' | 'profile' | 'settings';

interface SidebarProps {
  user: UserProfile;
  activeView: AppView;
  conversations: Conversation[];
  activeConversationId: string | null;
  onNavigate: (view: AppView) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onLogout: () => void;
}

export function Sidebar({
  user,
  activeView,
  conversations,
  activeConversationId,
  onNavigate,
  onNewChat,
  onSelectConversation,
  onLogout,
}: SidebarProps) {
  const navItems: Array<{ id: AppView; label: string; icon: typeof Compass }> = [
    { id: 'chat', label: 'Genie Chat', icon: MessageSquare },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'MCP & Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-borderWarm flex flex-col h-full">
      <div className="px-5 py-4 border-b border-borderWarm">
        <Logo size="sm" />
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onNavigate('chat');
          }}
          className="w-full py-2.5 px-3.5 rounded-2xl bg-charcoal hover:bg-charcoal/90 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Conversation</span>
        </button>
      </div>

      <nav className="px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? 'bg-coral-50 text-coral-600'
                  : 'text-mutedInk hover:bg-warm/70 hover:text-charcoal'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-4 px-3 flex-1 overflow-y-auto scrollbar-thin">
        <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-mutedInk/70">
          Recent Chats
        </p>
        <div className="space-y-1">
          {conversations.length === 0 ? (
            <p className="px-2 text-[11px] text-mutedInk">No conversations yet.</p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => {
                  onSelectConversation(conv.id);
                  onNavigate('chat');
                }}
                className={`w-full text-left px-2.5 py-2 rounded-xl text-xs truncate transition-colors ${
                  activeView === 'chat' && activeConversationId === conv.id
                    ? 'bg-warm font-semibold text-charcoal'
                    : 'text-mutedInk hover:bg-cream hover:text-charcoal'
                }`}
              >
                {conv.title}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="p-3 border-t border-borderWarm bg-cream/40">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-charcoal truncate">{user.name}</p>
            <p className="text-[11px] text-mutedInk truncate">
              {user.city} • {user.diet}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-lg text-mutedInk hover:text-red-600 hover:bg-red-50 transition-colors"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
