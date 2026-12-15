/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import {
  RotateCw,
  Play,
  Square,
  Trash2,
  Plus,
  Settings2,
  Clock,
  ExternalLink,
  ChevronDown,
  Info,
  Maximize2
} from 'lucide-react';

import { motion, AnimatePresence } from 'motion/react';
import { RefreshTask, RefreshPreset } from './types';

const PRESETS: RefreshPreset[] = [5, 10, 15, 30, 60];

const STORAGE_KEY = 'auto_refresher_tasks';

const playAlertSound = () => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(800, audioCtx.currentTime); // High pitch beep
    oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.2); // Drop pitch fast

    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.2);
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

const playErrorSound = () => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    // Sawtooth gives a harsher, more noticeable "error" texture
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(150, audioCtx.currentTime); // Low pitch error sound
    oscillator.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.4);

    gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.4);
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

export default function App() {
  // Listen for 404 alerts from background
  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      const handleMessage = (message: any) => {
        if (message.type === 'PLAY_404_ALERT') {
          playErrorSound();
          setTasks(prevTasks => {
            const updatedTasks = prevTasks.map(t => {
              if (t.tabId === message.tabId) {
                if (typeof chrome !== 'undefined' && chrome.runtime) {
                  chrome.runtime.sendMessage({ type: 'STOP_REFRESH', tabId: t.tabId });
                }
                return { ...t, isActive: false, hasError: true };
              }
              return t;
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));
            return updatedTasks;
          });
        }
      };
      chrome.runtime.onMessage.addListener(handleMessage);
      return () => {
        chrome.runtime.onMessage.removeListener(handleMessage);
      };
    }
  }, []);

  const [tasks, setTasks] = useState<RefreshTask[]>([]);
  const [currentUrl, setCurrentUrl] = useState('https://example.com');
  const [currentTabId, setCurrentTabId] = useState<number | undefined>();
  const [selectedInterval, setSelectedInterval] = useState<number>(30);
  const [customInterval, setCustomInterval] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'create' | 'dashboard'>('create');

  // Load tasks on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as RefreshTask[];
        if (typeof chrome !== 'undefined' && chrome.alarms) {
          // Sync with real alarms to prevent timer reset
          Promise.all(parsed.map(async (t) => {
            if (t.isActive && t.tabId) {
              const alarm = await chrome.alarms.get(`refresh-${t.tabId}`);
              if (alarm) {
                const timeLeft = Math.ceil((alarm.scheduledTime - Date.now()) / 1000);
                return { ...t, timeLeft: timeLeft > 0 ? timeLeft : t.interval };
              }
            }
            return { ...t, timeLeft: t.interval };
          })).then(syncedTasks => setTasks(syncedTasks));
        } else {
          // Fallback for demo purposes
          setTasks(parsed.map(t => ({ ...t, timeLeft: t.interval })));
        }
      } catch (e) {
        console.error('Failed to parse tasks', e);
      }
    }

    // Listen for cross-window storage changes (e.g., from popout)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as RefreshTask[];
          if (typeof chrome !== 'undefined' && chrome.alarms) {
            Promise.all(parsed.map(async (t) => {
              if (t.isActive && t.tabId) {
                const alarm = await chrome.alarms.get(`refresh-${t.tabId}`);
                if (alarm) {
                  const timeLeft = Math.ceil((alarm.scheduledTime - Date.now()) / 1000);
                  return { ...t, timeLeft: timeLeft > 0 ? timeLeft : t.interval };
                }
              }
              return { ...t, timeLeft: t.interval };
            })).then(syncedTasks => setTasks(syncedTasks));
          } else {
            setTasks(parsed);
          }
        } catch (err) {
          console.error('Failed to parse tasks from storage event', err);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Get current tab URL on mount separately
  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0] && tabs[0].url) {
          if (tabs[0].url.startsWith('chrome-extension://')) {
            setCurrentUrl('');
          } else {
            setCurrentUrl(tabs[0].url);
          }
          setCurrentTabId(tabs[0].id);
        }
      });
    } else {
      if (window.location.href.startsWith('chrome-extension://')) {
        setCurrentUrl('');
      } else {
        setCurrentUrl(window.location.href);
      }
    }
  }, []);

  // Global heartbeat for countdowns
  useEffect(() => {
    const intervalId = setInterval(() => {
      setTasks(prev => prev.map(task => {
        if (!task.isActive) return task;

        const effectiveInterval = Math.max(5, task.interval);
        const newTimeLeft = task.timeLeft - 1;
        if (newTimeLeft <= 0) {
          // O background.ts é o responsável por dar o reload na aba de fato.
          // Aqui apenas reiniciamos a contagem visual no popup.
          return { ...task, timeLeft: effectiveInterval, lastRefreshed: Date.now() };
        }
        return { ...task, timeLeft: newTimeLeft };
      }));
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

  const handleStartRefresh = () => {
    let interval = customInterval ? parseInt(customInterval) : selectedInterval;
    if (isNaN(interval) || interval <= 0) return;

    // Minimum interval of 5 seconds
    if (interval < 5) {
      interval = 5;
    }

    if (!currentUrl || currentUrl.trim() === '') {
      playAlertSound();
      return;
    }

    let targetUrl = currentUrl.trim();
    if (!/^https?:\/\//i.test(targetUrl) && !/^file:\/\//i.test(targetUrl)) {
      targetUrl = 'https://' + targetUrl;
    }

    const startTaskWithTab = (tabId: number, url: string) => {
      setTasks(prevTasks => {
        const existingIndex = prevTasks.findIndex(t => t.url === url);
        let updatedTasks: RefreshTask[];

        if (existingIndex >= 0) {
          updatedTasks = [...prevTasks];
          updatedTasks[existingIndex] = {
            ...updatedTasks[existingIndex],
            interval,
            isActive: true,
            timeLeft: interval,
            tabId
          };
        } else {
          const newTask: RefreshTask = {
            id: crypto.randomUUID(),
            url,
            title: url.replace(/^https?:\/\//, '').split('/')[0] || 'Unknown Page',
            interval,
            isActive: true,
            timeLeft: interval,
            lastRefreshed: Date.now(),
            tabId
          };
          updatedTasks = [newTask, ...prevTasks];
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));

        if (typeof chrome !== 'undefined' && chrome.runtime) {
          chrome.runtime.sendMessage({ type: 'START_REFRESH', tabId, interval });
        }

        return updatedTasks;
      });

      setActiveTab('dashboard');
      setCustomInterval('');
    };

    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({}, (allTabs) => {
        // Try to find a tab that exactly matches the URL
        const existingTab = allTabs.find(t => t.url && (t.url === targetUrl || t.url === targetUrl + '/'));

        if (existingTab && existingTab.id) {
          startTaskWithTab(existingTab.id, targetUrl);
        } else {
          // Open a new tab
          chrome.tabs.create({ url: targetUrl, active: false }, (newTab) => {
            if (newTab && newTab.id) {
              startTaskWithTab(newTab.id, targetUrl);
            }
          });
        }
      });
    } else {
      startTaskWithTab(Date.now(), targetUrl);
    }
  };

  const openPopout = () => {
    if (typeof chrome !== 'undefined' && chrome.windows) {
      chrome.windows.create({
        url: 'index.html',
        type: 'popup',
        width: 480,
        height: 600
      });
      window.close();
    }
  };

  const toggleTask = (id: string) => {
    const updatedTasks = tasks.map(t => {
      if (t.id === id) {
        const newIsActive = !t.isActive;
        // Sync with background script
        if (typeof chrome !== 'undefined' && chrome.runtime && t.tabId) {
          if (newIsActive) {
            chrome.runtime.sendMessage({ type: 'START_REFRESH', tabId: t.tabId, interval: t.interval });
          } else {
            chrome.runtime.sendMessage({ type: 'STOP_REFRESH', tabId: t.tabId });
          }
        }
        return { ...t, isActive: newIsActive, timeLeft: newIsActive ? t.interval : t.timeLeft, hasError: newIsActive ? false : t.hasError };
      }
      return t;
    });
    setTasks(updatedTasks);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));
  };

  const removeTask = (id: string) => {
    const taskToRemove = tasks.find(t => t.id === id);
    if (taskToRemove && typeof chrome !== 'undefined' && chrome.runtime && taskToRemove.tabId) {
      chrome.runtime.sendMessage({ type: 'STOP_REFRESH', tabId: taskToRemove.tabId });
    }
    const updatedTasks = tasks.filter(t => t.id !== id);
    setTasks(updatedTasks);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));
  };

  const updateTaskInterval = (id: string, newInterval: number) => {
    const updatedTasks = tasks.map(t => {
      if (t.id === id) {
        const effectiveInterval = Math.max(5, newInterval);
        if (typeof chrome !== 'undefined' && chrome.runtime && t.tabId && t.isActive) {
          chrome.runtime.sendMessage({ type: 'START_REFRESH', tabId: t.tabId, interval: effectiveInterval });
        }
        return { ...t, interval: newInterval, timeLeft: Math.min(t.timeLeft, effectiveInterval) };
      }
      return t;
    });
    setTasks(updatedTasks);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));
  };

  return (
    <div className="w-[480px] min-h-[600px] h-screen mx-auto bg-[#fdfdfd] text-[#1a1a1a] font-sans overflow-hidden flex flex-col shadow-2xl relative border-x border-gray-100">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50/50 rounded-full -mr-16 -mt-16 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-50/50 rounded-full -ml-24 -mb-24 blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="px-5 py-6 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">

          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
            <RotateCw className="w-5 h-5 text-white" />
          </div>

          <div>
            <h1 className="text-base font-bold tracking-tight text-gray-900 leading-none">Auto Refresher</h1>
            <p className="text-[10px] font-medium text-gray-400 mt-1 uppercase tracking-widest">Page & Div</p>
          </div>

        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={openPopout}
            title="Pop out window"
            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <div className="flex bg-gray-50 p-1 rounded-lg border border-gray-100">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${activeTab === 'create' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              New
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all relative ${activeTab === 'dashboard' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Active
              {tasks.filter(t => t.isActive).length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-500 rounded-full border-2 border-white" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-5 custom-scrollbar">
        {activeTab === 'create' ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <section className="space-y-3">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Target URL</label>
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:border-indigo-200 transition-colors group relative overflow-hidden">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center group-hover:bg-indigo-50 transition-colors">
                    <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                  </div>
                  <input
                    type="text"
                    value={currentUrl}
                    onChange={(e) => setCurrentUrl(e.target.value)}
                    className="flex-1 text-sm font-medium bg-transparent border-none focus:ring-0 truncate text-gray-600"
                    placeholder="Enter URL to refresh..."
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Refresh Interval</label>

              <div className="grid grid-cols-5 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    onClick={() => { setSelectedInterval(p); setCustomInterval(''); }}
                    className={`h-10 rounded-lg text-xs font-bold border transition-all ${selectedInterval === p && !customInterval
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300'
                      }`}
                  >
                    {p}s
                  </button>
                ))}
              </div>

              <div className="relative mt-4 mb-2">
                <div className="flex items-center">
                  <div className="absolute left-4 pointer-events-none">
                    <Clock className={`w-4 h-4 ${customInterval && parseInt(customInterval) < 5 ? 'text-red-400' : 'text-gray-400'}`} />
                  </div>
                  <input
                    type="number"
                    value={customInterval}
                    onChange={(e) => setCustomInterval(e.target.value)}
                    placeholder="Custom seconds..."
                    className={`w-full pl-11 pr-4 py-3 text-sm bg-white border rounded-xl focus:ring-2 transition-all font-medium ${customInterval && parseInt(customInterval) < 5
                      ? 'border-red-400 focus:ring-red-100 focus:border-red-500 text-red-600'
                      : 'border-gray-200 focus:ring-indigo-100 focus:border-indigo-400 text-gray-700'
                      }`}
                  />
                </div>
                {customInterval && parseInt(customInterval) < 5 && (
                  <p className="absolute -bottom-5 left-1 text-[10px] font-bold text-red-500">
                    Mínimo de 5 segundos
                  </p>
                )}
              </div>
            </section>

            <div className="pt-4">
              <button
                onClick={handleStartRefresh}
                className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xl shadow-indigo-100 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Auto Refresh
              </button>
              <div className="mt-4 p-3 bg-blue-50/50 rounded-lg flex gap-3">
                <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <p className="text-[11px] text-blue-700 leading-relaxed font-medium">
                  The refresher will remain active for this page until manually stopped. All tasks are saved automatically.
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {tasks.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-20 text-center"
                >
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <RotateCw className="w-8 h-8 text-gray-200" />
                  </div>
                  <p className="text-sm font-medium text-gray-400">No active refreshers</p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="mt-3 text-xs font-bold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg"
                  >
                    Setup your first one
                  </button>
                </motion.div>
              ) : (
                tasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`p-4 rounded-2xl border transition-all ${task.isActive
                      ? 'bg-white border-indigo-100 shadow-lg shadow-indigo-50/30'
                      : 'bg-gray-50 border-gray-100'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-gray-900 truncate">{task.title}</h3>
                          {task.isActive && !task.hasError && (
                            <span className="flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                            </span>
                          )}
                          {task.hasError && (
                            <span className="flex h-2 w-2 relative" title="404 Error Detected">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                            </span>
                          )}
                        </div>
                        <p className={`text-[10px] truncate mt-0.5 ${task.hasError ? 'text-red-500 font-bold' : 'text-gray-400'}`}>
                          {task.hasError && <span className="mr-1">[404]</span>}
                          {task.url}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleTask(task.id)}
                          className={`p-2 rounded-lg transition-colors ${task.isActive
                            ? 'bg-red-50 text-red-500 hover:bg-red-100'
                            : 'bg-green-50 text-green-500 hover:bg-green-100'
                            }`}
                        >
                          {task.isActive ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                        </button>
                        <button
                          onClick={() => removeTask(task.id)}
                          className="p-2 rounded-lg bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-none">Timer</span>
                          <span className="text-lg font-mono font-bold text-gray-800 leading-none mt-1.5 flex items-baseline">
                            {Math.floor(task.timeLeft / 60)}:{(task.timeLeft % 60).toString().padStart(2, '0')}
                            <span className="text-[10px] text-gray-400 font-sans ml-1">/ {task.interval}s</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center bg-gray-100 p-1 rounded-lg">
                        <input
                          type="number"
                          value={task.interval}
                          onChange={(e) => updateTaskInterval(task.id, parseInt(e.target.value) || 0)}
                          onBlur={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            if (val < 5) updateTaskInterval(task.id, 5);
                          }}
                          className={`w-12 text-center bg-transparent border-none text-xs font-bold focus:ring-0 p-0 ${task.interval < 5 ? 'text-red-500' : 'text-gray-700'}`}
                        />
                        <span className="text-[10px] font-bold text-gray-400 pr-2">SEC</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-4 h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-indigo-500"
                        initial={false}
                        animate={{ width: `${(task.timeLeft / task.interval) * 100}%` }}
                        transition={{ type: 'tween', ease: 'linear', duration: 1 }}
                      />
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        )}
      </main>

      <footer className="px-5 py-3 border-t border-gray-100 flex items-center justify-between bg-white text-[10px] text-gray-400 font-medium">
        <div className="flex items-center gap-2">
          <Settings2 className="w-3 h-3" />
          <span>Local storage enabled</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
          <span>Extension Mode</span>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e5e7eb;
          border-radius: 10px;
        }
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>
    </div>
  );
}
