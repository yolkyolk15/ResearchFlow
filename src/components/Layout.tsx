import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, Send, Edit3, Briefcase, Bell, Search, LogOut, Loader2, AlertCircle, Clock, Info, Wrench, Settings, Sun, Moon } from 'lucide-react';
import { ResearchFlowLogo } from './ResearchFlowLogo';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/client';

const SidebarItem = ({ to, icon: Icon, label }: { to: string; icon: React.ElementType; label: string }) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        clsx(
          'flex items-center gap-3 px-4 py-3 rounded-lg transition-colors mb-1',
          isActive
            ? 'bg-primary/10 text-primary font-medium'
            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-200'
        )
      }
    >
      <Icon className="w-5 h-5" />
      <span>{label}</span>
    </NavLink>
  );
};

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ papers: any[], projects: any[] }>({ papers: [], projects: [] });
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Settings state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  // Notification states
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Polling every 5 minutes
      const interval = setInterval(fetchNotifications, 5 * 60 * 1000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleNotificationClick = (link: string) => {
    setIsNotificationOpen(false);
    navigate(link);
  };

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        setIsSearching(true);
        try {
          const { data } = await api.get(`/search?q=${encodeURIComponent(searchQuery)}`);
          setSearchResults(data);
          setShowResults(true);
        } catch (error) {
          console.error('Search error:', error);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults({ papers: [], projects: [] });
        setShowResults(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleResultClick = (type: 'paper' | 'project', item: any) => {
    setShowResults(false);
    setSearchQuery('');
    if (type === 'paper') {
      const routes = {
        PUBLISHED: '/published',
        UNDER_REVIEW: '/under-review',
        IN_PREPARATION: '/in-preparation'
      };
      navigate(routes[item.status as keyof typeof routes] || '/published');
    } else {
      navigate('/projects');
    }
  };

  const handleLogout = () => {
    if (window.confirm('您确定要退出登录吗？')) {
      logout();
      navigate('/login');
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return '科研概况';
      case '/published': return '已发表论文';
      case '/under-review': return '投稿中论文';
      case '/in-preparation': return '待投稿论文';
      case '/projects': return '科研项目';
      case '/tools': return '科研工具';
      default: return '科研概况';
    }
  };

  return (
    <div className="flex h-screen bg-background dark:bg-gray-950 font-sans text-gray-900 dark:text-gray-100 transition-colors duration-300">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col fixed h-full z-40">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
          <ResearchFlowLogo size={32} />
          <span className="text-xl font-bold text-gray-800 dark:text-gray-100 tracking-tight">ResearchFlow</span>
        </div>
        
        <nav className="flex-1 p-4 overflow-y-auto pt-6">
          <SidebarItem to="/" icon={LayoutDashboard} label="科研概况" />
          <SidebarItem to="/published" icon={FileText} label="已发表论文" />
          <SidebarItem to="/under-review" icon={Send} label="投稿中论文" />
          <SidebarItem to="/in-preparation" icon={Edit3} label="待投稿论文" />
          <SidebarItem to="/projects" icon={Briefcase} label="科研项目" />
          <SidebarItem to="/tools" icon={Wrench} label="科研工具" />
        </nav>

        <div className="mt-auto p-4 border-t border-gray-100 dark:border-gray-800 relative" ref={settingsRef}>
          {isSettingsOpen && (
            <div className="absolute bottom-full left-4 right-4 mb-2 p-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-800 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-200 z-50">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 mb-2">主题设置</p>
              <div className="flex gap-2">
                <button 
                  onClick={() => setTheme('light')}
                  className={clsx(
                    "flex-1 flex items-center justify-center gap-2 py-1.5 rounded-md text-xs transition-all focus:outline-none",
                    theme === 'light' ? "bg-primary/10 text-primary font-bold dark:bg-gray-800 dark:text-primary" : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                  )}
                >
                  <Sun size={14} /> 浅色
                </button>
                <button 
                  onClick={() => setTheme('dark')}
                  className={clsx(
                    "flex-1 flex items-center justify-center gap-2 py-1.5 rounded-md text-xs transition-all focus:outline-none",
                    theme === 'dark' ? "bg-primary text-white font-bold dark:bg-gray-800 dark:text-primary dark:border dark:border-primary/40" : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                  )}
                >
                  <Moon size={14} /> 深色
                </button>
              </div>
            </div>
          )}

          <button 
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={clsx(
              "flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-colors focus:outline-none bg-transparent",
              isSettingsOpen ? "bg-primary/10 text-primary font-medium dark:bg-gray-800 dark:text-primary" : "text-gray-600 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-300"
            )}
          >
            <Settings className="w-5 h-5" />
            <span>设置</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 ml-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-8 sticky top-0 z-40">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">{getPageTitle()}</h1>
            
            <div className="relative" ref={searchRef}>
              <div className="relative">
                {isSearching ? (
                  <Loader2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                )}
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => searchQuery.trim().length >= 2 && setShowResults(true)}
                  placeholder="搜索论文或项目..." 
                  className="pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 w-64 transition-all focus:bg-white dark:focus:bg-gray-700 focus:w-80 dark:text-gray-100"
                />
              </div>

              {showResults && (
                <div className="absolute top-full left-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden max-h-[400px] overflow-y-auto">
                  {searchResults.papers.length === 0 && searchResults.projects.length === 0 ? (
                    <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      未找到相关结果
                    </div>
                  ) : (
                    <div className="py-2">
                      {searchResults.papers.length > 0 && (
                        <div>
                          <div className="px-4 py-2 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider bg-gray-50/50 dark:bg-gray-900/80">
                            论文
                          </div>
                          {searchResults.papers.map((paper) => (
                            <button
                              key={`paper-${paper.id}`}
                              onClick={() => handleResultClick('paper', paper)}
                              className="w-full text-left px-4 py-2.5 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex flex-col gap-0.5"
                            >
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-1">{paper.title}</span>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                                {paper.status === 'PUBLISHED' ? '已发表' : paper.status === 'UNDER_REVIEW' ? '投稿中' : '待投稿'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.projects.length > 0 && (
                        <div>
                          <div className="px-4 py-2 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider bg-gray-50/50 dark:bg-gray-900/80 mt-2 border-t border-gray-100 dark:border-gray-800">
                            科研项目
                          </div>
                          {searchResults.projects.map((project) => (
                            <button
                              key={`project-${project.id}`}
                              onClick={() => handleResultClick('project', project)}
                              className="w-full text-left px-4 py-2.5 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex flex-col gap-0.5"
                            >
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-1">{project.name}</span>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                                {project.status === 'ACTIVE' ? '进行中' : '已结题'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative" ref={notificationRef}>
              <button 
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className={clsx(
                  "p-2 rounded-full relative transition-colors focus:outline-none bg-transparent",
                  isNotificationOpen ? "bg-gray-100 dark:bg-gray-800 text-primary" : "text-gray-500 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                )}
              >
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-white dark:border-gray-900">
                    {notifications.length}
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <div className="absolute top-full right-0 mt-2 w-80 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-gray-50/50 dark:bg-gray-900/50">
                    <span className="text-sm font-bold text-gray-800 dark:text-gray-100">系统提醒</span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 px-2 py-0.5 rounded-full border border-gray-100 dark:border-gray-700">
                      共 {notifications.length} 条
                    </span>
                  </div>
                  
                  <div className="max-h-[400px] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center">
                        <div className="w-12 h-12 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-3">
                          <Bell className="w-6 h-6 text-gray-300 dark:text-gray-700" />
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">暂无提醒事项</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-50 dark:divide-gray-800">
                        {notifications.map((notification) => (
                          <button
                            key={notification.id}
                            onClick={() => handleNotificationClick(notification.link)}
                            className="w-full text-left p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex gap-3 group"
                          >
                            <div className={clsx(
                              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                              notification.priority === 'HIGH' ? "bg-red-50 dark:bg-red-900/20 text-red-500" : "bg-blue-50 dark:bg-blue-900/20 text-blue-500"
                            )}>
                              {notification.type.includes('DEADLINE') || notification.type.includes('OVERDUE') ? (
                                <AlertCircle size={18} />
                              ) : notification.type.includes('TIMEOUT') ? (
                                <Clock size={18} />
                              ) : (
                                <Info size={18} />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-0.5">
                                <span className={clsx(
                                  "text-xs font-bold",
                                  notification.priority === 'HIGH' ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-gray-100"
                                )}>
                                  {notification.title}
                                </span>
                                <span className="text-[10px] text-gray-400 dark:text-gray-500">{notification.date}</span>
                              </div>
                              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2 group-hover:text-gray-700 dark:group-hover:text-gray-200">
                                {notification.message}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {notifications.length > 0 && (
                    <div className="px-4 py-2 border-t border-gray-100 dark:border-gray-700 bg-gray-50/30 dark:bg-gray-900/30 text-center">
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 italic">提醒事项将根据数据实时更新</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="w-px h-6 bg-gray-200 dark:bg-gray-800 mx-1" />

            <div className="flex items-center gap-3 pl-2">
              <div className="flex items-center gap-3">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full object-cover border border-gray-100 dark:border-gray-800" />
                ) : (
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white font-bold text-xs">
                    {user?.name?.[0]?.toUpperCase() || 'S'}
                  </div>
                )}
                <div className="hidden lg:block">
                  <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-tight">{user?.name || '未登录'}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">{user?.email}</p>
                </div>
              </div>
              <button 
                onClick={handleLogout}
                className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors ml-1 bg-transparent"
                title="退出登录"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 p-6 overflow-y-auto">
          <div className="h-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
