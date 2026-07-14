import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  MessageSquare, MessageCircle, Send, ArrowLeft,
  Zap, Star, CheckCircle2, Shield, User
} from 'lucide-react';
import useRealtimeConversation from "../hooks/useRealtimeConversation";
import { sendDirectMessage, markConversationAsRead, } from "../services/firebase/directMessageService";

/**
 * ChatPage — Full-page Direct Messaging Hub
 * Mobile: single-panel slide (list → thread), WhatsApp style
 * Tablet: 2-panel split
 * Desktop: 3-panel (list | thread | context)
 *
 * Uses flex + translateX on mobile, NO absolute positioning.
 * This prevents the blank-page bug caused by parent wrappers with no height.
 */
export default function ChatPage() {
  const {
    user,
    volunteers,
    organizers,
    activeTasks,
    conversations,
    activeDirectChatVolunteerId,
    setActiveDirectChat,
  } = useApp();

  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);
  const [search, setSearch] = useState("");


  // On mount only: if a contact was pre-selected (from notification / task details), open it.
  useEffect(() => {
    if (activeDirectChatVolunteerId) {
      setSelectedId(activeDirectChatVolunteerId);
      setActiveDirectChat(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // INTENTIONALLY only on mount

  // ── Thread helpers ────────────────────────────────────────────
  const getThread = () => [];

  const getUnreadCount = (partnerUid) => {

      const conversationId =
          [user.uid, partnerUid]
              .sort()
              .join("_");

      const conversation =
          conversations.find(
              c => c.id === conversationId
          );

      if (!conversation) return 0;

      return (
          conversation.unreadCounts?.[user.uid] || 0
      );

  };
  // ── Contact List & Dynamic Sorting ──────────────────────────
const getContacts = () => {

  if (!user) return [];

  const otherOrganizers = organizers.filter(
    o => o.uid !== user.uid
  );

  const otherVolunteers = volunteers.filter(
    v =>
      v.uid !== user.uid &&
      v.approvalStatus === "approved"
  );

  const rawContacts = [
    ...otherOrganizers,
    ...otherVolunteers,
  ];

  const isTaskMember = (contactUid) => {
    return activeTasks.some(t => {
      const crew = [
        ...(t.acceptedBy || []),
        ...(t.interestedVolunteers || []),
      ];
      return crew.includes(user.uid) && crew.includes(contactUid);
    });
  };

  return [...rawContacts].sort((a, b) => {

    const unreadA = getUnreadCount(a.uid);
    const unreadB = getUnreadCount(b.uid);

    if (unreadA > 0 && unreadB === 0) return -1;
    if (unreadB > 0 && unreadA === 0) return 1;

    const memberA = isTaskMember(a.uid);
    const memberB = isTaskMember(b.uid);

    if (memberA && !memberB) return -1;
    if (memberB && !memberA) return 1;

    const threadA = getThread(a.uid);
    const threadB = getThread(b.uid);

    const lastA = threadA.at(-1)?.createdAt?.toMillis?.() || 0;
    const lastB = threadB.at(-1)?.createdAt?.toMillis?.() || 0;

    return lastB - lastA || a.name.localeCompare(b.name);

  });

};
  const contacts = getContacts();

  const organizerContacts = contacts.filter(
    c => c.role === "organizer"
);

const volunteerContacts = contacts.filter(
    c => c.role === "volunteer"
);

  const filteredOrganizerContacts = organizerContacts.filter(contact =>
    contact.name.toLowerCase().includes(search.toLowerCase())
);

const filteredVolunteerContacts = volunteerContacts.filter(contact =>
    contact.name.toLowerCase().includes(search.toLowerCase())
);


  const selectedContact = selectedId
    ? contacts.find(c => c.uid === selectedId)
    : null;


  const thread = useRealtimeConversation(
      user?.uid,
      selectedId
  );

  // ── Auto scroll to latest message ────────────────────────────
  useEffect(() => {
    if (thread.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thread.length]);


  useEffect(() => {

  if (!selectedId || !user) return;

  markConversationAsRead(
    user.uid,
    selectedId
  );

}, [selectedId, thread, user]);


  const handleSelect = async (uid) => {

      setSelectedId(uid);
      setInput("");

      await markConversationAsRead(
          user.uid,
          uid
      );

  };

const handleSend = async (e) => {

    e.preventDefault();

    if (!input.trim() || !selectedContact) return;

    await sendDirectMessage(
        user,
        selectedContact,
        input.trim()
    );

    setInput("");

};

  const sendQuick = async (text) => {

      if (!selectedContact) return;

      await sendDirectMessage(
          user,
          selectedContact,
          text
      );

  };

  const QUICK_REPLIES = ['Understood ✓', 'On my way!', 'Need help here', 'Task done!'];

  const getContactTasks = (contactId) =>
    activeTasks.filter(t => (t.acceptedBy || []).includes(contactId));

  const getOnlineStatus = (contact) => {
    if (!contact) return { label: 'Offline', dot: 'offline' };
    if (contact.role === 'organizer') return { label: 'Coordinator', dot: 'online' };
    const onTask = activeTasks.some(t => (t.acceptedBy || []).includes(contact.uid));
    if (onTask) return { label: 'On Task', dot: 'busy' };
    if (contact.available) return { label: 'Available', dot: 'online' };
    return { label: 'Offline', dot: 'offline' };
  };

  const initials = (name) =>
    name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

  if (!user) return null;

  const renderContact = (contact) => {
  const unread = getUnreadCount(contact.uid);
  const lastMsg = getThread(contact.uid).slice(-1)[0];
  const status = getOnlineStatus(contact);
  const isSelected = selectedId === contact.uid;

  return (
    <button
      key={contact.uid}
      className={`cp-partner-item ${isSelected ? "active" : ""}`}
      onClick={() => handleSelect(contact.uid)}
    >
      <div className="cp-partner-avatar-wrap">
        <div className="cp-partner-avatar">
          {initials(contact.name)}
        </div>

        <span
          className={`chat-status-dot chat-status-dot--${status?.dot}`}
        />
      </div>

      <div className="cp-partner-meta">
        <div className="cp-partner-name-row">
          <span className="cp-partner-name">
            {contact.name}
          </span>

          {unread > 0 && (
            <span className="cp-unread-badge">
              {unread}
            </span>
          )}
        </div>

        <span className="cp-partner-preview">
          {lastMsg
            ? lastMsg.text.slice(0, 38) +
              (lastMsg.text.length > 38 ? "…" : "")
            : <em>Start a conversation</em>}
        </span>
      </div>
    </button>
  );
};

  // ── Sidebar panel JSX ──────────────────────────────────────
  const SidebarPanel = (
    <div className="cp-sidebar">
      <div className="cp-sidebar-header">
        <MessageCircle size={15} />
        <h3>Direct Messages</h3>
      </div>

              <div className="cp-search-wrapper">

          <input
              type="text"
              className="cp-search"
              placeholder="🔎 Search crew..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
          />

      </div>

      <div className="cp-partner-list">
        {contacts.length === 0 ? (
  <div className="cp-empty">
    <User size={28} />
    <p>No contacts yet.</p>
    <span>No crew members available.</span>
  </div>
) : (
  <>
    {organizerContacts.length > 0 && (
      <>
        <div className="cp-contact-section">
          <Shield size={12} />
          <span>Coordinators</span>
        </div>

        {filteredOrganizerContacts.map(renderContact)}
      </>
    )}

    {volunteerContacts.length > 0 && (
      <>
        <div className="cp-contact-section">
          <User size={12} />
          <span>Volunteers</span>
        </div>

        {filteredVolunteerContacts.map(renderContact)}
      </>
    )}
  </>
)}
      </div>
    </div>
  );

  // ── Thread panel JSX ───────────────────────────────────────
  const ThreadPanel = (
    <div className="cp-thread">
      {!selectedId ? (
        <div className="cp-thread-placeholder">
          <MessageSquare size={36} />
          <h3>Select a conversation</h3>
          <p>Choose a crew member to start coordination.</p>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="cp-thread-header">
            <button
              className="cp-back-btn"
              onClick={() => setSelectedId(null)}
              aria-label="Back to contacts"
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
            <div className="cp-thread-avatar">{initials(selectedContact?.name)}</div>
            <div className="cp-thread-info">
              <span className="cp-thread-name">{selectedContact?.name || 'Unknown'}</span>
              <span className="cp-thread-role">
                {selectedContact?.role === 'organizer'
                  ? 'Coordinator'
                  : (selectedContact?.rankTitle || 'Volunteer')}
              </span>
            </div>
          </div>

          {/* Messages — justify-content flex-end pushes messages to bottom */}
          <div className="cp-messages" style={{ justifyContent: thread.length > 0 ? 'flex-end' : 'center' }}>
            {thread.length === 0 ? (
              <div className="cp-no-msgs">
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: 'rgba(99,102,241,0.12)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  marginBottom: 4
                }}>
                  <MessageSquare size={24} style={{ color: 'var(--accent, #6366f1)', opacity: 0.8 }} />
                </div>
                <p style={{ fontWeight: 600 }}>No messages yet</p>
                <span>Say hi to {selectedContact?.name?.split(' ')[0] || 'your contact'} 👋</span>
              </div>
            ) : (
              <>
                <div className="cp-thread-start-hint">
                  Today
                </div>
                {thread.map(msg => {
                  if (!msg?.text?.trim()) return null;
                  const isMe = msg.senderUid === user.uid;
                  return (
                    <div key={msg.id} className={`cp-bubble-row ${isMe ? 'mine' : 'theirs'}`}>
                      {!isMe && (
                        <div className="cp-bubble-avatar">
                          {initials(msg.senderName)}
                        </div>
                      )}
                      <div className={`cp-bubble ${isMe ? 'cp-bubble-sent' : 'cp-bubble-received'}`}>
                        {!isMe && <span className="cp-bubble-sender">{msg.senderName}</span>}
                        <p>{msg.text}</p>

                        <div className="cp-bubble-footer">

                            <span className="cp-bubble-time">
                                {msg.createdAt
                                    ? msg.createdAt.toDate().toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                      })
                                    : ""}
                            </span>
                                    
                            {isMe && (
                                <span className="cp-read-status">
                                    {msg.read ? "✓✓" : "✓"}
                                </span>
                            )}

                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Replies */}
          <div className="cp-quick-replies">
            {QUICK_REPLIES.map(r => (
              <button key={r} className="cp-quick-btn" onClick={() => sendQuick(r)}>
                {r}
              </button>
            ))}
          </div>

          {/* Input */}
          <form className="cp-input-form" onSubmit={handleSend}>
            <input
              type="text"
              className="cp-input-field"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={`Message ${selectedContact?.name || ''}…`}
              maxLength={300}
              autoComplete="off"
            />
            <button type="submit" className="cp-send-btn" disabled={!input.trim()}>
              <Send size={14} />
              <span>Send</span>
            </button>
          </form>
        </>
      )}
    </div>
  );

  // ── Context panel JSX (desktop only) ──────────────────────
  const ContextPanel = (
    <div className="cp-context">
      {!selectedContact ? (
        <div className="cp-context-empty">
          <Shield size={24} />
          <p>Select a contact to view their profile.</p>
        </div>
      ) : (
        <div className="cp-context-body">
          <div className="cp-ctx-profile">
            <div className="cp-ctx-avatar">{initials(selectedContact.name)}</div>
            <h4 className="cp-ctx-name">{selectedContact.name}</h4>
            <span className="cp-ctx-role">
              {selectedContact.role === 'organizer' ? 'Event Coordinator' : selectedContact.rankTitle || 'Volunteer'}
            </span>
            {(() => {
              const s = getOnlineStatus(selectedContact);
              return (
                <span className={`chat-ctx-status chat-ctx-status--${s?.dot}`}>
                  <span className={`chat-status-dot chat-status-dot--${s?.dot}`} />
                  {s?.label}
                </span>
              );
            })()}
          </div>

          {selectedContact.role !== 'organizer' && (
            <div className="chat-ctx-stats">
              <div className="chat-ctx-stat">
                <span className="chat-ctx-stat-val">{selectedContact.xp || 0}</span>
                <span className="chat-ctx-stat-label">XP</span>
              </div>
              <div className="chat-ctx-stat">
                <span className="chat-ctx-stat-val">Lvl {selectedContact.level || 1}</span>
                <span className="chat-ctx-stat-label">Level</span>
              </div>
              <div className="chat-ctx-stat">
                <span className="chat-ctx-stat-val">{selectedContact.tasksCompleted || 0}</span>
                <span className="chat-ctx-stat-label">Tasks</span>
              </div>
            </div>
          )}

          {selectedContact.role !== 'organizer' && (selectedContact.skills || []).length > 0 && (
            <div className="chat-ctx-section">
              <span className="chat-ctx-section-label">Skills</span>
              <div className="chat-ctx-skills">
                {(selectedContact.skills || []).map(s => (
                  <span key={s} className="chat-ctx-skill-chip">{s}</span>
                ))}
              </div>
            </div>
          )}

          {selectedContact.role !== 'organizer' && (() => {
            const tasks = getContactTasks(selectedContact.uid);
            if (tasks.length === 0) return null;
            return (
              <div className="chat-ctx-section">
                <span className="chat-ctx-section-label">Active Tasks</span>
                {tasks.map(t => (
                  <button
                    key={t.id}
                    className="chat-ctx-task-link"
                    onClick={() => navigate(`/task/${t.id}`)}
                  >
                    <Zap size={11} />
                    <span>{t.title}</span>
                  </button>
                ))}
              </div>
            );
          })()}

          {selectedContact.role !== 'organizer' && (
            <div className="chat-ctx-section">
              <span className="chat-ctx-section-label">Performance</span>
              <div className="chat-ctx-perf-row">
                <CheckCircle2 size={11} />
                <span>Response rate: {selectedContact.responseRate || 0}%</span>
              </div>
              {selectedContact.streakCount > 0 && (
                <div className="chat-ctx-perf-row">
                  <Star size={11} />
                  <span>Streak: {selectedContact.streakCount} tasks</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="cp-root">
      {/* Mobile: sliding panels via translateX */}
      <div className={`cp-mobile-slider ${selectedId ? 'cp-thread-open' : ''}`}>
        {SidebarPanel}
        {ThreadPanel}
      </div>

      {/* Tablet/Desktop: flex row */}
      <div className="cp-desktop-layout">
        {SidebarPanel}
        {ThreadPanel}
        {ContextPanel}
      </div>
    </div>
  );
}