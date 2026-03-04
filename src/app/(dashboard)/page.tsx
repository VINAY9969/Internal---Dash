"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import { formatDistanceToNow, format, isToday, isTomorrow } from "date-fns";

export default function Dashboard() {
  const supabase = createClient();
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    missed: 0,
    pending: 0
  });
  const [teamActivity, setTeamActivity] = useState<any[]>([]);
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [upcomingMeetings, setUpcomingMeetings] = useState<any[]>([]);

  // Scheduling state
  const [isScheduling, setIsScheduling] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("");

  // Time Tracker state
  const [time, setTime] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [notification, setNotification] = useState<{ msg: string, type: 'error' | 'success' } | null>(null);

  const showMessage = (msg: string, type: 'error' | 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isActive) {
      interval = setInterval(() => {
        setTime((prevTime) => prevTime + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive]);

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [hours, minutes, seconds]
      .map((val) => val.toString().padStart(2, "0"))
      .join(":");
  };

  const handleToggleTimer = () => {
    setIsActive(!isActive);
  };

  const handleResetTimer = () => {
    setIsActive(false);
    setTime(0);
  };

  useEffect(() => {
    const loadDashboardData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch profile for role
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (profile) setCurrentUser(profile);

      // Fetch all tasks for stats
      const { data: allTasks } = await supabase.from('tasks').select('*, profiles:assignee_id(name, avatar)').order('created_at', { ascending: false });

      if (allTasks) {
        const todayStr = new Date().toISOString().split('T')[0];

        setStats({
          total: allTasks.length,
          completed: allTasks.filter(t => t.status === 'Completed').length,
          missed: allTasks.filter(t => t.status === 'Pending' && t.due_date && t.due_date < todayStr).length,
          pending: allTasks.filter(t => t.status === 'Pending').length,
        });

        // Override status to Missed for UI mapping
        const mappedTasks = allTasks.map(t => {
          if (t.status === "Pending" && t.due_date && t.due_date < todayStr) {
            return { ...t, status: "Missed" };
          }
          return t;
        });

        // Get unique team activity (up to 4)
        setTeamActivity(mappedTasks.slice(0, 4));

        // Get recent tasks for sidebar (up to 5)
        setRecentTasks(mappedTasks.filter(t => t.status !== 'Completed').slice(0, 5));
      }

      // Fetch up to 5 upcoming meetings
      const { data: meetings } = await supabase
        .from('meetings')
        .select('*')
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at', { ascending: true })
        .limit(5);

      if (meetings) {
        setUpcomingMeetings(meetings);
      } else {
        setUpcomingMeetings([]);
      }
    };

    loadDashboardData();
  }, [supabase]);

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingTitle || !meetingLink || !meetingDate || !meetingTime) return;

    const scheduledDate = new Date(`${meetingDate}T${meetingTime}`);

    const { error } = await supabase.from('meetings').insert({
      title: meetingTitle,
      link: meetingLink,
      scheduled_at: scheduledDate.toISOString(),
      created_by: currentUser?.id
    });

    if (!error) {
      setMeetingTitle("");
      setMeetingLink("");
      setMeetingDate("");
      setMeetingTime("");
      setIsScheduling(false);
      // Reload meeting data
      const { data: meetings } = await supabase
        .from('meetings')
        .select('*')
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at', { ascending: true })
        .limit(5);
      setUpcomingMeetings(meetings || []);
    } else {
      showMessage("Error scheduling meeting: " + error.message, "error");
    }
  };

  const handleDeleteMeeting = async (id: string) => {
    if (!confirm("Are you sure you want to delete this meeting?")) return;
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (!error) {
      showMessage("Meeting deleted successfully.", "success");
      setUpcomingMeetings(prev => prev.filter(m => m.id !== id));
    } else {
      showMessage("Error deleting meeting: " + error.message, "error");
    }
  };

  const formatMeetingTime = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) return `Today at ${format(date, 'h:mm a')}`;
    if (isTomorrow(date)) return `Tomorrow at ${format(date, 'h:mm a')}`;
    return format(date, 'MMM d, yyyy h:mm a');
  };

  const completionPercentage = stats.total === 0 ? 0 : Math.round((stats.completed / (stats.total || 1)) * 100);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed": return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
      case "Missed": return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
      case "Pending":
      default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
    }
  };

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Plan, prioritize, and accomplish your tasks with ease.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
          {currentUser?.role === 'Admin' && (
            <button
              onClick={() => setIsScheduling(true)}
              className="px-5 py-2.5 bg-primary hover:bg-primary-light text-white rounded-full font-medium shadow-lg shadow-primary/30 flex items-center justify-center gap-2 transition-all w-full sm:w-auto"
            >
              <span className="material-icons-round text-lg">calendar_today</span>
              Schedule Meeting
            </button>
          )}
          <button className="hidden sm:inline-flex px-5 py-2.5 bg-surface-light dark:bg-surface-dark border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-full font-medium transition-all">
            Import Data
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 text-sm font-medium transition-all ${notification.type === 'error'
          ? 'bg-red-50 text-red-600 border border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/50'
          : 'bg-green-50 text-green-600 border border-green-100 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/50'
          }`}>
          <span className="material-icons-round">
            {notification.type === 'error' ? 'error_outline' : 'check_circle'}
          </span>
          {notification.msg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-primary text-white rounded-2xl p-6 shadow-lg shadow-primary/20 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-white/10 rounded-full transition-transform group-hover:scale-150 duration-500"></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <h3 className="font-medium text-white/90">Total Tasks</h3>
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              <span className="material-icons-round text-sm -rotate-45">arrow_forward</span>
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-4xl font-bold mb-2">{stats.total}</div>
            <div className="flex items-center gap-2 text-xs bg-white/20 w-fit px-2 py-1 rounded-lg backdrop-blur-sm">
              <span className="material-icons-round text-[10px]">analytics</span>
              <span>Overall Tracked</span>
            </div>
          </div>
        </div>
        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="font-medium text-gray-600 dark:text-gray-300">Completed</h3>
            <div className="w-8 h-8 border border-gray-200 dark:border-gray-600 rounded-full flex items-center justify-center text-gray-400">
              <span className="material-icons-round text-sm -rotate-45">arrow_forward</span>
            </div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2 text-gray-900 dark:text-white">{stats.completed}</div>
            <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 w-fit px-2 py-1 rounded-lg">
              <span className="material-icons-round text-[10px]">check</span>
              <span>Finished Tracking</span>
            </div>
          </div>
        </div>
        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="font-medium text-gray-600 dark:text-gray-300">Missed</h3>
            <div className="w-8 h-8 border border-gray-200 dark:border-gray-600 rounded-full flex items-center justify-center text-gray-400">
              <span className="material-icons-round text-sm -rotate-45">arrow_forward</span>
            </div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2 text-gray-900 dark:text-white">{stats.missed}</div>
            <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 w-fit px-2 py-1 rounded-lg">
              <span className="material-icons-round text-[10px]">warning</span>
              <span>Overdue Tasks</span>
            </div>
          </div>
        </div>
        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="font-medium text-gray-600 dark:text-gray-300">Pending Tasks</h3>
            <div className="w-8 h-8 border border-gray-200 dark:border-gray-600 rounded-full flex items-center justify-center text-gray-400">
              <span className="material-icons-round text-sm -rotate-45">arrow_forward</span>
            </div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2 text-gray-900 dark:text-white">{stats.pending}</div>
            <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-gray-500 mt-2.5">
              <span>Awaiting Action</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div className="md:col-span-3 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
              <div className="mb-6">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Productivity</h3>
              </div>
              <div className="h-40 flex items-end justify-between gap-3 px-2 overflow-x-auto pb-4 scrollbar-hide">
                <div className="w-12 h-[60%] shrink-0 bg-pattern-lines rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">S</div>
                </div>
                <div className="w-12 h-[80%] shrink-0 bg-gray-800 rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">M</div>
                </div>
                <div className="w-12 h-[65%] shrink-0 bg-gray-400 rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-white dark:bg-gray-700 shadow px-2 py-0.5 rounded text-[10px] font-bold text-gray-600 dark:text-white border border-gray-100 dark:border-gray-600 mb-1 z-10">74%</div>
                  <div className="w-2 h-2 bg-white rounded-full absolute top-2 left-1/2 -translate-x-1/2 border-2 border-gray-400"></div>
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">T</div>
                </div>
                <div className="w-12 h-[90%] shrink-0 bg-primary rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">W</div>
                </div>
                <div className="w-12 h-[75%] shrink-0 bg-pattern-lines rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">T</div>
                </div>
                <div className="w-12 h-[50%] shrink-0 bg-pattern-lines rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">F</div>
                </div>
                <div className="w-12 h-[60%] shrink-0 bg-pattern-lines rounded-full relative group cursor-pointer transition-all hover:opacity-80">
                  <div className="text-xs text-center mt-2 absolute -bottom-6 w-full text-gray-400">S</div>
                </div>
              </div>
              <div className="h-6"></div>
            </div>
            <div className="md:col-span-2 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Upcoming Meetings</h3>
                {currentUser?.role === 'Admin' && (
                  <button
                    onClick={() => setIsScheduling(true)}
                    className="w-8 h-8 rounded-full bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-colors"
                    title="Schedule Meeting"
                  >
                    <span className="material-icons-outlined text-lg">add</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-4">
                {upcomingMeetings.length > 0 ? (
                  upcomingMeetings.map(meeting => (
                    <div key={meeting.id} className="border-l-4 border-primary rounded-r-xl bg-gray-50/80 dark:bg-gray-800/40 p-4 hover:bg-gray-100/80 dark:hover:bg-gray-800/60 transition-colors">
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-1.5">
                        {meeting.title}
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-1.5">
                        <span className="material-icons-outlined text-[13px]">schedule</span>
                        {formatMeetingTime(meeting.scheduled_at)}
                      </p>
                      <div className="flex items-center gap-4">
                        <a
                          href={meeting.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-primary hover:text-primary-light transition-colors flex items-center gap-1"
                        >
                          <span className="material-icons-round text-[14px]">videocam</span>
                          Join
                        </a>
                        {currentUser?.role === 'Admin' && (
                          <button
                            onClick={() => handleDeleteMeeting(meeting.id)}
                            className="text-xs font-medium text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
                          >
                            <span className="material-icons-outlined text-[14px]">delete_outline</span>
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                    <span className="material-icons-outlined text-4xl text-gray-200 dark:text-gray-700 mb-2">event_available</span>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No meetings scheduled</p>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">Your schedule is clear.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Recent Collaboration</h3>
              </div>
              <div className="space-y-5">
                {teamActivity.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No recent activity.</p>
                ) : (
                  teamActivity.map((t) => (
                    <div key={t.id} className="flex items-start gap-3">
                      <img alt={t.profiles?.name || 'User'} className="w-10 h-10 rounded-full object-cover border border-gray-100 dark:border-gray-700" src={t.profiles?.avatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"} />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-0.5">
                          <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">{t.profiles?.name || 'Unknown User'}</h4>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${getStatusColor(t.status)}`}>{t.status}</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">Working on <span className="text-gray-700 dark:text-gray-300 font-medium">{t.title}</span></p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col items-center justify-center">
              <div className="w-full text-left mb-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Task Progress</h3>
              </div>
              <div className="relative mb-6 mt-4">
                <div className="relative w-48 h-24 overflow-hidden">
                  <svg className="w-full h-full transform" viewBox="0 0 200 100">
                    <path className="dark:stroke-gray-700" d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#E5E7EB" strokeDasharray="2,5" strokeWidth="25"></path>
                    {/* Semi-Circle SVG: Full dasharray is roughly 251. length is mapped to percentage */}
                    <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#000" style={{ strokeDashoffset: `${251 - (completionPercentage / 100) * 251}`, strokeDasharray: '251' }} className="stroke-primary" strokeLinecap="round" strokeWidth="25"></path>
                  </svg>
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center">
                    <span className="text-4xl font-bold text-gray-900 dark:text-white">{completionPercentage}%</span>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Tasks Completed</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-4 text-xs mt-4">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-primary"></div>
                  <span className="text-gray-600 dark:text-gray-300">Completed</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-gray-500"></div>
                  <span className="text-gray-600 dark:text-gray-300">In Progress</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-gray-300 bg-pattern-dots"></div>
                  <span className="text-gray-600 dark:text-gray-300">Pending</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Active Tasks</h3>
            </div>
            <div className="space-y-6">
              {recentTasks.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">No active tasks.</p>
              ) : (
                recentTasks.map(t => (
                  <div key={t.id} className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                      <span className="material-icons-round text-xl">bolt</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-gray-900 dark:text-white">{t.title}</h4>
                      <p className="text-[10px] text-gray-400 mt-1">Due date: {new Date(t.due_date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-black rounded-2xl p-6 shadow-lg shadow-black/20 text-white relative overflow-hidden border border-gray-900">
            <div className="absolute inset-0 opacity-20">
              <div className="absolute -top-10 -right-10 w-40 h-40 border-[20px] border-gray-500 rounded-full blur-sm"></div>
              <div className="absolute top-10 -right-4 w-32 h-32 border-[15px] border-gray-600 rounded-full blur-sm"></div>
              <div className="absolute top-28 -right-0 w-24 h-24 border-[10px] border-gray-700 rounded-full blur-sm"></div>
            </div>
            <div className="relative z-10">
              <h3 className="text-sm font-medium text-gray-300 mb-6">Time Tracker</h3>
              <div className="text-4xl font-mono font-bold tracking-wider mb-6 text-gray-100">
                {formatTime(time)}
              </div>
              <div className="flex gap-4">
                <button
                  onClick={handleToggleTimer}
                  className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:bg-gray-200 transition-colors"
                >
                  <span className="material-icons-round">{isActive ? 'pause' : 'play_arrow'}</span>
                </button>
                <button
                  onClick={handleResetTimer}
                  className="w-10 h-10 rounded-full bg-gray-600 text-white flex items-center justify-center shadow-lg hover:bg-gray-700 transition-colors"
                >
                  <span className="material-icons-round">stop</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isScheduling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 w-full max-w-md shadow-2xl border border-gray-100 dark:border-gray-700 animate-in zoom-in duration-300">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Schedule Meeting</h2>
              <button onClick={() => setIsScheduling(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
                <span className="material-icons-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleScheduleMeeting} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Meeting Title</label>
                <input
                  required
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none transition-all"
                  placeholder="e.g. Weekly Sync"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Meeting Link</label>
                <input
                  required
                  type="url"
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none transition-all"
                  placeholder="https://meet.google.com/..."
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Date</label>
                  <input
                    required
                    type="date"
                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none transition-all"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Time</label>
                  <input
                    required
                    type="time"
                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none transition-all"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="w-full bg-primary hover:bg-primary-light text-white font-bold py-4 rounded-xl shadow-lg shadow-primary/20 transition-all mt-4">
                Confirm Schedule
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
