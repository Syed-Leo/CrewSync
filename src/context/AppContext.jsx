import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";
import {
    INITIAL_ACTIVE_TASKS,
    INITIAL_TASK_HISTORY,
} from "../data/mockData";
import { useAuth } from "./AuthContext";
import { subscribeToLeaderboard , approveUser as approveUserInFirestore, rejectUser as rejectUserInFirestore, updateVolunteerAvailability, } from "../services/firebase/userService";
import { calculateLevelInfo, XP_REWARDS, ACHIEVEMENTS } from '../data/xpConfig';
import { getTasks , subscribeToTasks, expireTaskInFirestore, expressInterestInFirestore, approveInterestInFirestore, } from "../services/firebase/taskService";
import useRealtimeTasks from "../hooks/useRealtimeTasks";
import useRealtimeNotifications from "../hooks/useRealtimeNotifications";
import useRealtimeUsers from "../hooks/useRealtimeUsers";
import { subscribeToUnreadConversations } from "../services/firebase/unreadService";
import toast from "react-hot-toast";
import {
    getTaskTypes,
    addTaskType,
    deleteTaskType,
    subscribeToTaskTypes,
} from "../services/firebase/taskTypeService";

import {
    getLocations,
    addLocation as addLocationToFirestore,
    deleteLocation as deleteLocationFromFirestore,
    subscribeToLocations,
} from "../services/firebase/locationService";

// ─────────────────────────────────────────────────────────────
// VERSION MIGRATION
// ─────────────────────────────────────────────────────────────
const CURRENT_VERSION = 'v2.1';
const checkAndMigrateVersion = () => {
  const savedVersion = localStorage.getItem('crewsync-version');
  if (savedVersion !== CURRENT_VERSION) {
    const keysToRemove = [
      'crewsync-user',
      'crewsync-volunteers',
      'crewsync-users',
      'crewsync-activeTasks',
      'crewsync-taskHistory',
      'crewsync-notifications',
      'crewsync-version',
      'crewsync-locations',
      'crewsync-taskTypes'
    ];
    keysToRemove.forEach(k => localStorage.removeItem(k));
    localStorage.setItem('crewsync-version', CURRENT_VERSION);
  }
};
checkAndMigrateVersion();

const AppContext = createContext(null);

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// XP / Achievement utilities are in src/data/xpConfig.js

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// PERSISTENCE HELPERS
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const loadPersistedData = (key, defaultData) => {
  const saved = localStorage.getItem(`crewsync-${key}`);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('Error loading localStorage key', key, e);
    }
  }
  return defaultData;
};


// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// INITIAL STATE
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Protect seeded accounts from stale localStorage approvalStatus.
// vol-1..vol-4 must always be approvalStatus:'approved' so they can't get
// stuck on the pending-approval page after a data reset.

const initialState = {
  user: null,
  activeTasks: loadPersistedData('activeTasks', INITIAL_ACTIVE_TASKS),
  taskHistory: loadPersistedData('taskHistory', INITIAL_TASK_HISTORY),
  volunteers: [],
  users: [],
  organizer: null,
  notifications: loadPersistedData('notifications', []),
  taskTypes: [],
  locations: [],
  theme: localStorage.getItem('crewsync-theme') || 'dark',
  celebration: null,
  activeDirectChatVolunteerId: null,
};

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// REDUCER
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function appReducer(state, action) {

  
  switch (action.type) {

    // â”€â”€ Auth â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    case 'LOGIN':
      return { ...state, user: action.payload };

    case 'LOGOUT':
      return { ...state, user: null };

    case 'SYNC_USER':
      return { ...state, user: action.payload };

    // â”€â”€ Celebration â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    case 'TRIGGER_CELEBRATION':
      return { ...state, celebration: action.payload };

    case 'CLEAR_CELEBRATION':
      return { ...state, celebration: null };


    // â”€â”€ Task Chat â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    case 'SEND_CHAT_MESSAGE': {
      const { taskId, senderId, senderName, text } = action.payload;
      const message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId,
        senderName,
        text,
        timestamp: Date.now(),
      };

      const updateTaskMessages = t => {
        if (t.id === taskId) {
          return { ...t, messages: [...(t.messages || []), message] };
        }
        return t;
      };

      return {
        ...state,
        activeTasks: activeTasks.map(updateTaskMessages),
        taskHistory: state.taskHistory.map(updateTaskMessages),
      };
    }

    case 'MARK_NOTIFICATION_READ':
      return {
        ...state,
        notifications: state.notifications.map(n =>
          n.id === action.payload ? { ...n, read: true } : n
        ),
      };

    case 'DISMISS_NOTIFICATION':
      return {
        ...state,
        notifications: state.notifications.filter(n => n.id !== action.payload),
      };

    case 'CLEAR_ALL_NOTIFICATIONS':
      return { ...state, notifications: [] };


      return {
        ...state,
        directMessages: [...(state.directMessages || []), newMessage],
        notifications: [notif, ...state.notifications]
      };
    

    // ── Theme ─────────────────────────────────────────────────────────────
    case 'TOGGLE_THEME': {
      const newTheme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('crewsync-theme', newTheme);
      return { ...state, theme: newTheme };
    }


    case 'DELETE_LOCATION': {
      const targetLoc = action.payload;
      return { ...state, locations: state.locations.filter(loc => loc !== targetLoc) };
    }

    case 'DELETE_SKILL': {
      const targetSkill = action.payload;
      return { ...state, taskTypes: state.taskTypes.filter(sk => sk !== targetSkill) };
    }


    default:
      return state;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// PROVIDER
// ──────────────────────────────────────────────────────────────────────────
export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [taskTypes, setTaskTypes] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [locations, setLocations] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const firestoreUsers = useRealtimeUsers();
  const organizers =
    firestoreUsers.filter(u => u.role === "organizer");

  const notifications = useRealtimeNotifications(state.user?.uid);

  useEffect(() => {

      if (!notifications.length) return;

      const newest = notifications[0];

      if (
          newest.type === "direct_message" &&
          newest.status === "unread" &&
          newest.senderUid !== authUser?.uid
      ) {

          toast(`💬 ${newest.senderName}: ${newest.message}`);

          const audio = new Audio("/sounds/message.mp3");
          audio.volume = 0.4;
          audio.play().catch(() => {});

      }

  }, [notifications]);

  useEffect(() => {

      const unsubscribe = subscribeToLeaderboard((users) => {


          setLeaderboard(users);

      });

      return () => unsubscribe();

  }, []);

useEffect(() => {

    const unsubscribe =
        subscribeToTaskTypes((data) => {

            setTaskTypes(
                data.map(type => type.name)
            );

        });

    return unsubscribe;

}, []);

    const activeTasks = useRealtimeTasks();

  // Apply theme class to body
  useEffect(() => {
    if (state.theme === 'light') {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
  }, [state.theme]);

  useEffect(() => {

      const unsubscribe =
          subscribeToLocations((data) => {

              setLocations(
                  data.map(location => location.name)
              );

          });

      return unsubscribe;

  }, []);

  // Persist all critical state to localStorage
  useEffect(() => {
    localStorage.setItem('crewsync-version', CURRENT_VERSION);
  }, [state.user, activeTasks, state.taskHistory, state.volunteers, state.notifications, state.locations, state.directMessages]);

  // ── Auto-expire tasks when their expiresAt wall-clock time is passed ──
  useEffect(() => {
    const tickExpiry = async () => {

      const now = Date.now();

      for (const task of activeTasks) {

          if (
              task.expiresAt &&
              task.expiresAt <= now
          ) {

              await expireTaskInFirestore(task.id);

          }

      }

  }; 
    tickExpiry(); // run once immediately
    const interval = setInterval(tickExpiry, 15000); // then every 15s
    return () => clearInterval(interval);
  }, [activeTasks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep logged-in user synced with volunteers list (approval, xp, etc.)

  useEffect(() => {
    if (state.user && state.user.role !== 'organizer') {
      const match = state.volunteers.find(v => v.uid === state.user.uid);
      if (
        match &&
        (match.approvalStatus !== state.user.approvalStatus ||
          match.role !== state.user.role ||
          match.xp !== state.user.xp ||
          match.achievements?.length !== state.user.achievements?.length)
      ) {
        dispatch({ type: 'SYNC_USER', payload: match });
      }
    }
  }, [state.volunteers, state.user]);



  // ── Auth actions ──────────────────────────────────────────────────────
  const login = useCallback(user => dispatch({ type: 'LOGIN', payload: user }), []);
  const logout = useCallback(() => dispatch({ type: 'LOGOUT' }), []);
  const signup = useCallback(userInfo => dispatch({ type: 'SIGNUP', payload: userInfo }), []);

  // â”€â”€ Task actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const expressInterest = useCallback(async (taskId, uid) => {
      await expressInterestInFirestore(taskId, uid);
  }, []);

  const approveInterest = useCallback(async (taskId, uid) => {
      await approveInterestInFirestore(taskId, uid);
  }, []);

  // â”€â”€ Task Chat â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const sendChatMessage = useCallback((taskId, senderId, senderName, text) => {
    dispatch({ type: 'SEND_CHAT_MESSAGE', payload: { taskId, senderId, senderName, text } });
  }, []);


  const toggleAvailability = useCallback(async (uid, available) => {
      await updateVolunteerAvailability(uid, available);
  }, []);

  const dismissNotification = useCallback(
    id => dispatch({ type: 'DISMISS_NOTIFICATION', payload: id }), []
  );
  const markNotificationRead = useCallback(
    id => dispatch({ type: 'MARK_NOTIFICATION_READ', payload: id }), []
  );
  const clearAllNotifications = useCallback(
    () => dispatch({ type: 'CLEAR_ALL_NOTIFICATIONS' }), []
  );
  const toggleTheme = useCallback(() => dispatch({ type: 'TOGGLE_THEME' }), []);


  const setActiveDirectChat = useCallback(
    (volunteerId) =>
      dispatch({ type: 'SET_ACTIVE_DIRECT_CHAT', payload: volunteerId }),
    []
  );

  const approveUser = useCallback(async (uid) => {
      await approveUserInFirestore(uid);
  }, []);

  const rejectUser = useCallback(async (uid) => {
      await rejectUserInFirestore(uid);
  }, []);

  const clearCelebration = useCallback(() => dispatch({ type: 'CLEAR_CELEBRATION' }), []);

  const removeVolunteer = useCallback(async (uid) => {
      await deleteVolunteer(uid);
  }, []);

  // â”€â”€ Dynamic field callbacks â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const addLocation = async (loc) => {
    await addLocationToFirestore(loc);
};

const addSkill = async (skill) => {
    await addTaskType(skill);
};
const deleteLocation = async (name) => {
    const data = await getLocations();

    const location = data.find(l => l.name === name);

    if (location) {
        await deleteLocationFromFirestore(location.id);
    }
};

const deleteSkill = async (name) => {
    const data = await getTaskTypes();

    const skill = data.find(s => s.name === name);

    if (skill) {
        await deleteTaskType(skill.id);
    }
};

  // â”€â”€ Leaderboard score helper (exported for convenience) â”€â”€
  const computeLeaderboardScore = useCallback(vol => {
    return (
      (vol.xp || 0) +
      (vol.tasksCompleted || 0) * 10 +
      (vol.criticalTasksCompleted || 0) * 20 +
      (vol.responseRate || 0) * 5
    );
  }, []);


  const { user: authUser } = useAuth();


  const unreadConversationCount = conversations.filter(
      conversation =>
          (conversation.unreadCounts?.[authUser?.uid] || 0) > 0
  ).length;

    useEffect(() => {

    if (!authUser?.uid) {
        setConversations([]);
        return;
    }

    const unsubscribe =
        subscribeToUnreadConversations(
            authUser.uid,
            setConversations
        );

    return unsubscribe;

}, [authUser]);

  const value = {
    ...state,
    organizers,
    volunteers: firestoreUsers.filter(u => u.role === "volunteer"),
    users: firestoreUsers,
    user: authUser,
    notifications,
    taskTypes,
    leaderboard,
    locations,
    activeTasks,
    conversations,
    unreadConversationCount,
    // Auth
    login,
    logout,
    signup,
    // Interest
    expressInterest,
    approveInterest,
    // Chat
    sendChatMessage,
    // Availability / Busy Lock
    toggleAvailability,
    // Approvals
    approveUser,
    rejectUser,
    // Dynamic fields
    addLocation,
    deleteLocation,
    addSkill,
    deleteSkill,
    // Notifications
    dismissNotification,
    markNotificationRead,
    clearAllNotifications,
    // Theme
    toggleTheme,
    setActiveDirectChat,
    // Celebration
    clearCelebration,
    // Crew Moderation
    removeVolunteer,
    // Utilities
    computeLeaderboardScore,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
