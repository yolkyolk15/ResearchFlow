import { useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Clock, AlertCircle, CheckCircle2, Send, FileEdit, XCircle, Plus, Trash2, Loader2, User, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import clsx from 'clsx';
import api from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

const AUTHOR_ROLES = {
  FIRST: '第一作者',
  CO_FIRST: '共同一作',
  CORRESPONDING: '通讯作者',
  ORDINARY: '普通作者',
  FIRST_CORRESPONDING: '第一作者/通讯作者',
  CO_FIRST_CORRESPONDING: '共同一作/通讯作者'
};

const ROLE_COLORS: any = {
  FIRST: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 ring-red-600/20 dark:ring-red-400/20',
  CO_FIRST: 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 ring-orange-600/20 dark:ring-orange-400/20',
  CORRESPONDING: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 ring-blue-700/10 dark:ring-blue-400/20',
  ORDINARY: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 ring-gray-500/10 dark:ring-gray-400/20'
};

const ROLE_BADGE_MAP: Record<string, string[]> = {
  FIRST: ['FIRST'],
  CO_FIRST: ['CO_FIRST'],
  CORRESPONDING: ['CORRESPONDING'],
  ORDINARY: ['ORDINARY'],
  FIRST_CORRESPONDING: ['FIRST', 'CORRESPONDING'],
  CO_FIRST_CORRESPONDING: ['CO_FIRST', 'CORRESPONDING']
};

const renderAuthorRoleBadges = (role?: string, iconSize = 10) => {
  if (!role) return null;
  const roleKeys = ROLE_BADGE_MAP[role] || [];
  if (roleKeys.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {roleKeys.map((key) => (
        <span
          key={key}
          className={clsx(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium ring-1 ring-inset",
            ROLE_COLORS[key] || ROLE_COLORS.ORDINARY
          )}
        >
          <User size={iconSize} />
          {AUTHOR_ROLES[key as keyof typeof AUTHOR_ROLES]}
        </span>
      ))}
    </div>
  );
};

interface SubmissionRecord {
  id: number;
  journal: string;
  status: string;
  date: string;
  reason?: string;
}

interface Paper {
  id: number;
  title: string;
  authors: string;
  journal: string;
  column: string; // Used as stage
  casQuartile?: '1区' | '2区' | '3区' | '4区';
  quartile?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  authorRole?: 'FIRST' | 'CO_FIRST' | 'CORRESPONDING' | 'ORDINARY' | 'FIRST_CORRESPONDING' | 'CO_FIRST_CORRESPONDING';
  updatedAt: string;
  history: SubmissionRecord[];
  chineseCore?: string;
}

const CHINESE_CORES = [
  { id: '北大核心', name: '北大核心', color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
  { id: '南大核心', name: '南大核心', color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' },
  { id: 'CSCD', name: 'CSCD', color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
  { id: 'CSSCI', name: 'CSSCI', color: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' },
];

const ChineseCoreBadge = ({ core }: { core: string }) => {
  const config = CHINESE_CORES.find(c => c.id === core) || CHINESE_CORES[0];
  return (
    <span className={clsx('px-1.5 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap', config.color)}>
      {core}
    </span>
  );
};

const stages = [
  { id: 'submitted', label: '提交', icon: Send },
  { id: 'review', label: '外审', icon: Clock },
  { id: 'revision', label: '返修', icon: FileEdit },
  { id: 'decision', label: '终审', icon: CheckCircle2 },
];

const STATUS_MAP: Record<string, string> = {
  'submitted': 'SUBMITTED',
  'review': 'REVIEW',
  'revision': 'REVISION',
  'decision': 'DECISION'
};

const Timeline = ({ currentStage, date, history = [], onStageClick }: { currentStage: string, date: string, history?: SubmissionRecord[], onStageClick: (stage: string) => void }) => {
  const currentIndex = stages.findIndex(s => s.id === (currentStage || 'submitted'));
  
  const getStageInfo = (stageId: string, index: number) => {
    const targetStatus = STATUS_MAP[stageId];
    
    const getLatestRecord = (predicate: (r: SubmissionRecord) => boolean) => {
      return history.reduce<SubmissionRecord | undefined>((latest, record) => {
        if (!predicate(record)) return latest;
        if (!latest) return record;
        return new Date(record.date).getTime() > new Date(latest.date).getTime() ? record : latest;
      }, undefined);
    };

    const startRecord = getLatestRecord((r) => r.status === targetStatus);
    
    // Special handling for 'submitted': if no history, use the paper's updatedAt if it's the current stage? 
    // Actually, 'submitted' usually has a record if we added one. If not, we might not have a date.
    // But for the FIRST stage (submitted), we can assume if there's any record, the first one is submission, 
    // or look for 'SUBMITTED'.
    
    // If we are currently IN this stage
    if (index === currentIndex) {
      if (startRecord) {
        const startDate = new Date(startRecord.date);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - startDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        return {
          date: startDate.toISOString().split('T')[0],
          duration: `第${diffDays}天`
        };
      } else if (index === 0) {
         // Fallback for submitted if no record exists yet (e.g. just created)
         return { date: new Date(date).toISOString().split('T')[0], duration: '第1天' };
      }
    }
    
    // If this is a PAST stage
    if (index < currentIndex) {
      if (startRecord) {
        // Find when this stage ENDED. It ends when the NEXT stage started.
        const nextStageId = stages[index + 1].id;
        const nextTargetStatus = STATUS_MAP[nextStageId];
        // If next stage is decision, it could be ACCEPTED or REJECTED or just DECISION phase
        const endRecord =
          nextStageId === 'decision'
            ? getLatestRecord((r) => r.status === 'ACCEPTED' || r.status === 'REJECTED' || r.status === 'DECISION')
            : getLatestRecord((r) => r.status === nextTargetStatus);
        
        const startDateStr = new Date(startRecord.date).toISOString().split('T')[0];
        
        if (endRecord) {
             const endDateStr = new Date(endRecord.date).toISOString().split('T')[0];
             return {
                 date: startDateStr,
                 endDate: endDateStr
             };
        }
        return { date: startDateStr };
      }
    }

    return null;
  };

  return (
    <div className="w-full py-6">
      <div className="flex items-center justify-between relative">
        {/* Progress Bar Background */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-gray-100 dark:bg-gray-800 -z-10 rounded-full" />
        {/* Active Progress Bar */}
         <div 
            className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary -z-10 transition-all duration-500 rounded-full" 
            style={{ width: `${(currentIndex / (stages.length - 1)) * 100}%` }}
        />

        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const isActive = index <= currentIndex;
          const isCurrent = index === currentIndex;
          const info = getStageInfo(stage.id, index);

          return (
            <button 
                key={stage.id} 
                onClick={() => onStageClick(stage.id)}
                className="flex flex-col items-center gap-2 bg-white dark:bg-gray-900 px-2 group cursor-pointer focus:outline-none"
            >
              <div className={clsx(
                "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                isActive ? "bg-primary text-white border-primary dark:bg-gray-800 dark:text-primary dark:border-primary/50" : "bg-white dark:bg-gray-900 text-gray-300 dark:text-gray-600 border-gray-200 dark:border-gray-800 group-hover:border-primary/50",
                isCurrent && "ring-4 ring-primary/20"
              )}>
                <Icon size={18} />
              </div>
              <div className="text-center">
                <p className={clsx("text-xs font-medium", isActive ? "text-gray-900 dark:text-gray-100" : "text-gray-400 dark:text-gray-500")}>{stage.label}</p>
                 <div className="flex flex-col items-center mt-0.5 min-h-[24px]">
                    {info ? (
                        <>
                            <span className="text-[10px] text-gray-500 dark:text-gray-400">{info.date}</span>
                            {info.endDate && <span className="text-[10px] text-gray-400 dark:text-gray-500">↓</span>}
                            {info.endDate && <span className="text-[10px] text-gray-500 dark:text-gray-400">{info.endDate}</span>}
                            {info.duration && <span className="text-[10px] font-medium text-primary">{info.duration}</span>}
                        </>
                    ) : (
                        isActive ? <span className="text-[10px] text-gray-500 dark:text-gray-400">...</span> : null
                    )}
                 </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const QuartileBadge = ({ q, type = 'jcr' }: { q: string, type?: 'jcr' | 'cas' }) => {
  const colors: any = {
    Q1: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800',
    Q2: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    Q3: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800',
    Q4: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400 border-gray-200 dark:border-gray-700',
    '1区': 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
    '2区': 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    '3区': 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800',
    '4区': 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  };
  return (
    <span className={clsx('px-1.5 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap', colors[q] || colors.Q4)}>
      {type === 'cas' ? '中科院' : 'JCR'} {q}
    </span>
  );
};

const SubmissionCard = ({ submission, selected, onSelect, onEdit }: { submission: Paper, selected: boolean, onSelect: () => void, onEdit: (paper: Paper) => void }) => {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isTransitionModalOpen, setIsTransitionModalOpen] = useState(false);
  const [pendingStage, setPendingStage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm({ shouldUnregister: true });
  const transitionForm = useForm({ shouldUnregister: true });

  const [isEditHistoryOpen, setIsEditHistoryOpen] = useState(false);
  const [isEditStageDateOpen, setIsEditStageDateOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<SubmissionRecord | null>(null);
  
  const handleDelete = () => {
    if (window.confirm('你确定删除吗？删除后不可恢复')) {
      deleteMutation.mutate(submission.id);
    }
  };

  const stageDateForm = useForm({ shouldUnregister: true });

  const updateStageMutation = useMutation({
    mutationFn: (stage: string) => api.put(`/papers/${submission.id}`, { column: stage }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] }),
  });

  const addStageRecordMutation = useMutation({
    mutationFn: (data: any) => api.post(`/papers/${submission.id}/history`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] }),
  });

  const updateHistoryMutation = useMutation({
    mutationFn: ({ id, data }: { id: number, data: any }) => api.put(`/papers/${submission.id}/history/${id}`, data),
    onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['papers'] });
        setIsEditHistoryOpen(false);
        setIsEditStageDateOpen(false);
        setEditingRecord(null);
    }
  });

  const addHistoryMutation = useMutation({
    mutationFn: (data: any) => api.post(`/papers/${submission.id}/history`, {
        ...data,
        status: 'REJECTED'
    }),
    onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['papers'] });
        setIsRejectModalOpen(false);
        reset();
    }
  });
  
  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/papers/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] })
  });

  const deleteHistoryMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/papers/${submission.id}/history/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] })
  });

  const onRejectSubmit = (data: any) => {
      addHistoryMutation.mutate(data);
  };

  const onTransitionSubmit = async (data: any) => {
    if (!pendingStage) return;
    
    const status = STATUS_MAP[pendingStage];
    
    try {
      // 1. Add history record
      await addStageRecordMutation.mutateAsync({
          status: status,
          date: data.transitionDate,
          journal: submission.journal,
          reason: `Status changed to ${pendingStage}`
      });
      
      // 2. Update stage
      await updateStageMutation.mutateAsync(pendingStage);
      
      setIsTransitionModalOpen(false);
      setPendingStage(null);
      transitionForm.reset();
    } catch (error) {
      console.error('Failed to update status:', error);
      alert('更新状态失败，请稍后重试');
    }
  };

  const onEditHistorySubmit = (data: any) => {
    if (editingRecord) {
        updateHistoryMutation.mutate({ id: editingRecord.id, data });
    }
  };

  const onEditStageDateSubmit = (data: any) => {
    if (!editingRecord) return;

    if (!data.date) {
        if (window.confirm('确定要清除该状态日期吗？这将回退到上一状态。')) {
             const currentStageId = submission.column;
             const recordStatus = editingRecord.status;
             
             // Check if this record matches the current stage status
             if (STATUS_MAP[currentStageId] === recordStatus) {
                 const currentIndex = stages.findIndex(s => s.id === currentStageId);
                 if (currentIndex > 0) {
                     const prevStage = stages[currentIndex - 1].id;
                     updateStageMutation.mutate(prevStage);
                 }
             }
             
             deleteHistoryMutation.mutate(editingRecord.id);
             setIsEditStageDateOpen(false);
        }
        return;
    }

    updateHistoryMutation.mutate({ 
        id: editingRecord.id, 
        data: { 
            date: data.date,
            journal: editingRecord.journal,
            status: editingRecord.status,
            reason: editingRecord.reason
        } 
    });
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden mb-6 relative group">
       <div className={clsx("absolute top-6 left-2 z-10", selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity")}>
           <input 
              type="checkbox"
              className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4"
              checked={selected}
              onChange={onSelect}
           />
       </div>

      <div className="p-4 pl-10">
        <div className="flex flex-col gap-4">
            {/* Top Info (Title & Authors) */}
            <div className="border-b border-gray-100 dark:border-gray-800 pb-3 relative">
                <div className="flex items-start justify-between gap-4 mb-2">
                    <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 line-clamp-2 flex-1">{submission.title}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                        <button 
                            onClick={() => setIsRejectModalOpen(true)}
                            className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 px-2.5 py-1.5 rounded-lg transition-colors border border-red-100 dark:border-red-900/30 whitespace-nowrap dark:bg-gray-800"
                        >
                            记录拒稿
                        </button>
                        <button 
                            onClick={() => onEdit(submission)}
                            className="text-xs text-gray-600 dark:text-gray-400 hover:text-primary dark:hover:text-primary-light hover:bg-gray-50 dark:hover:bg-gray-700 px-2.5 py-1.5 rounded-lg transition-colors border border-gray-200 dark:border-gray-700 whitespace-nowrap dark:bg-gray-800"
                        >
                            编辑
                        </button>
                        <button 
                            onClick={handleDelete}
                            className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 px-2.5 py-1.5 rounded-lg transition-colors border border-gray-200 dark:border-gray-700 whitespace-nowrap dark:bg-gray-800"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {submission.journal && (
                        <span className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded text-[10px] font-medium border border-blue-100 dark:border-blue-800">
                            {submission.journal}
                        </span>
                    )}
                    {submission.casQuartile && <QuartileBadge q={submission.casQuartile} type="cas" />}
                    {submission.quartile && <QuartileBadge q={submission.quartile} type="jcr" />}
                    {submission.chineseCore && submission.chineseCore.split(',').filter(Boolean).map(core => (
                        <ChineseCoreBadge key={core} core={core} />
                    ))}
                    {renderAuthorRoleBadges(submission.authorRole)}
                </div>
            </div>

            {/* Bottom Timeline */}
            <div className="w-full">
                <Timeline 
                    currentStage={submission.column} 
                    date={submission.updatedAt}
                    history={submission.history} 
                    onStageClick={(stage) => {
                        const status = STATUS_MAP[stage];
                        const record = submission.history
                            .filter(r => {
                                if (stage === 'decision') {
                                    return ['ACCEPTED', 'REJECTED', 'DECISION'].includes(r.status);
                                }
                                return r.status === status;
                            })
                            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

                        if (record) {
                            setEditingRecord(record);
                            stageDateForm.reset({ date: new Date(record.date).toISOString().split('T')[0] });
                            setIsEditStageDateOpen(true);
                        } else if (stage !== submission.column) {
                            setPendingStage(stage);
                            transitionForm.reset({ transitionDate: new Date().toISOString().split('T')[0] });
                            setIsTransitionModalOpen(true);
                        }
                    }}
                />
            </div>
        </div>
      </div>

      {/* History Footer */}
      {submission.history && submission.history.filter(r => r.status === 'REJECTED').length > 0 && (
        <div className="border-t border-gray-50 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30">
          <button 
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className="w-full flex items-center justify-between px-6 py-3 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <div className="flex items-center gap-2">
                <AlertCircle size={14} className="text-orange-500 dark:text-orange-400" />
                <span>拒稿记录 ({submission.history.filter(r => r.status === 'REJECTED').length})</span>
            </div>
            {isHistoryOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          
          {isHistoryOpen && (
            <div className="px-6 py-4 space-y-3 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800">
                {submission.history.filter(r => r.status === 'REJECTED').map((record, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-sm">
                        <XCircle size={16} className="text-red-400 dark:text-red-500 mt-0.5" />
                        <div className="flex-1">
                            <div className="flex justify-between items-start">
                                <p className="font-medium text-gray-800 dark:text-gray-200">{record.journal} <span className="text-gray-400 dark:text-gray-500 font-normal text-xs ml-2">{new Date(record.date).toISOString().split('T')[0]}</span></p>
                                <div className="flex items-center gap-2">
                                    <button 
                                        onClick={() => {
                                            setEditingRecord(record);
                                            setIsEditHistoryOpen(true);
                                        }}
                                        className="text-xs text-gray-400 dark:text-gray-500 hover:text-primary dark:hover:text-primary-light rounded dark:bg-gray-800 dark:hover:bg-gray-700 px-2 py-1"
                                    >
                                        修改
                                    </button>
                                    <button 
                                        onClick={() => {
                                            if (window.confirm('你确定删除吗？删除后不可恢复')) {
                                                deleteHistoryMutation.mutate(record.id);
                                            }
                                        }}
                                        className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 rounded dark:bg-gray-800 dark:hover:bg-gray-700 px-2 py-1"
                                    >
                                        删除
                                    </button>
                                </div>
                            </div>
                            <p className="text-gray-500 dark:text-gray-400 mt-1">原因: {record.reason}</p>
                        </div>
                    </div>
                ))}
            </div>
          )}
        </div>
      )}

      <Modal isOpen={isRejectModalOpen} onClose={() => setIsRejectModalOpen(false)} title="记录拒稿">
        <form onSubmit={handleSubmit(onRejectSubmit)} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">被拒期刊</label>
                <input {...register('journal', { required: true })} defaultValue={submission.journal} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">日期</label>
                <input type="date" {...register('date', { required: true })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">拒稿原因</label>
                <textarea {...register('reason')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" rows={3} />
            </div>
            <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setIsRejectModalOpen(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">取消</button>
                <button type="submit" className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors">保存记录</button>
            </div>
        </form>
      </Modal>

      <Modal isOpen={isEditHistoryOpen} onClose={() => setIsEditHistoryOpen(false)} title="编辑拒稿记录">
        <form onSubmit={handleSubmit(onEditHistorySubmit)} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">被拒期刊</label>
                <input {...register('journal', { required: true })} defaultValue={editingRecord?.journal} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">日期</label>
                <input type="date" {...register('date', { required: true })} defaultValue={editingRecord?.date ? new Date(editingRecord.date).toISOString().split('T')[0] : ''} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">拒稿原因</label>
                <textarea {...register('reason')} defaultValue={editingRecord?.reason} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" rows={3} />
            </div>
            <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setIsEditHistoryOpen(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">取消</button>
                <button type="submit" className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors dark:bg-gray-800 dark:text-primary dark:border dark:border-primary/40 dark:hover:bg-gray-700">保存修改</button>
            </div>
        </form>
      </Modal>

      <Modal isOpen={isEditStageDateOpen} onClose={() => setIsEditStageDateOpen(false)} title="修改时间">
        <form onSubmit={stageDateForm.handleSubmit(onEditStageDateSubmit)} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">日期</label>
                <input 
                    type="date" 
                    {...stageDateForm.register('date')} 
                    className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" 
                />
            </div>
            <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setIsEditStageDateOpen(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">取消</button>
                <button type="submit" disabled={updateHistoryMutation.isPending} className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-60 transition-colors dark:bg-gray-800 dark:text-primary dark:border dark:border-primary/40 dark:hover:bg-gray-700">
                    {updateHistoryMutation.isPending ? '保存中...' : '保存修改'}
                </button>
            </div>
        </form>
      </Modal>

      <Modal isOpen={isTransitionModalOpen} onClose={() => setIsTransitionModalOpen(false)} title="更新状态日期">
        <form onSubmit={transitionForm.handleSubmit(onTransitionSubmit)} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">进入该状态的日期</label>
                <input 
                    type="date" 
                    {...transitionForm.register('transitionDate', { required: true })} 
                    defaultValue={new Date().toISOString().split('T')[0]}
                    className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" 
                />
            </div>
            <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setIsTransitionModalOpen(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">取消</button>
                <button type="submit" disabled={addStageRecordMutation.isPending || updateStageMutation.isPending} className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-60 disabled:cursor-not-allowed transition-colors dark:bg-gray-800 dark:text-primary dark:border dark:border-primary/40 dark:hover:bg-gray-700">
                  {addStageRecordMutation.isPending || updateStageMutation.isPending ? '更新中...' : '确认更新'}
                </button>
            </div>
        </form>
      </Modal>
    </div>
  );
};

export default function UnderReview() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, watch, getValues } = useForm();
  const selectedCores = watch('chineseCore') || [];

  const openLetPubSearch = () => {
    const journalName = getValues('journal');
    if (!journalName) {
      alert('请先输入期刊名称');
      return;
    }
    window.open(`https://www.letpub.com.cn/index.php?page=journalapp&view=search&searchname=${encodeURIComponent(journalName)}`, '_blank');
  };

  const handleBatchDelete = () => {
    if (window.confirm('你确定删除吗？删除后不可恢复')) {
      batchDeleteMutation.mutate(selectedIds);
    }
  };

  const { data: response, isLoading } = useQuery<{
    data: Paper[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }>({
    queryKey: ['papers', 'under_review', page],
    queryFn: async () => {
      const res = await api.get(`/papers?status=UNDER_REVIEW&page=${page}&limit=5`); // Larger cards, fewer items
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const papers = response?.data || [];
  const pagination = response?.pagination;

  const createMutation = useMutation({
    mutationFn: (newPaper: any) => api.post('/papers', { 
        ...newPaper, 
        authors: 'Me',
        status: 'UNDER_REVIEW',
        column: 'submitted' 
    }),
    onSuccess: (response, variables) => {
      const newPaper = response.data;
      // Create initial history record for SUBMITTED status
      api.post(`/papers/${newPaper.id}/history`, {
        status: 'SUBMITTED',
        date: variables.submissionDate ? new Date(variables.submissionDate).toISOString() : new Date().toISOString(),
        journal: newPaper.journal,
        reason: 'Initial submission'
      }).then(() => {
        queryClient.invalidateQueries({ queryKey: ['papers'] });
      });
      setIsCreateModalOpen(false);
      reset();
    },
    onError: (error) => {
      console.error('Failed to create paper:', error);
      alert('创建失败，请检查网络或重试');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/papers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setIsCreateModalOpen(false);
      setEditingPaper(null);
      reset();
    },
    onError: (error) => {
      console.error('Failed to update paper:', error);
      alert('更新失败，请重试');
    },
  });

  const batchDeleteMutation = useMutation({
    mutationFn: (ids: number[]) => api.post('/papers/batch-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setSelectedIds([]);
    },
  });

  const onSubmit = (data: any) => {
    const payload = {
      ...data,
      quartile: data.quartile || undefined,
      casQuartile: data.casQuartile || undefined,
      chineseCore: Array.isArray(data.chineseCore) ? data.chineseCore.join(',') : '',
    };
    if (editingPaper) {
      updateMutation.mutate({ id: editingPaper.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleEdit = (paper: Paper) => {
    setEditingPaper(paper);
    reset({
        title: paper.title,
        journal: paper.journal,
        quartile: paper.quartile,
        casQuartile: paper.casQuartile,
        authorRole: paper.authorRole,
        chineseCore: paper.chineseCore ? paper.chineseCore.split(',') : [],
    });
    setIsCreateModalOpen(true);
  };

  const handleCreate = () => {
    setEditingPaper(null);
    reset();
    setIsCreateModalOpen(true);
  };

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setEditingPaper(null);
    reset();
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(papers.map((p: Paper) => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  if (isLoading) return <div className="flex items-center justify-center min-h-[400px] text-gray-500 dark:text-gray-400">加载中...</div>;

  return (
    <div className="w-full space-y-6">
        <div className="flex justify-between items-center">
             <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                    <input 
                        type="checkbox"
                        className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4"
                        onChange={handleSelectAll}
                        checked={papers.length > 0 && selectedIds.length === papers.length}
                    />
                    全选本页
                </label>
                {selectedIds.length > 0 && (
                    <button
                    onClick={handleBatchDelete}
                    disabled={batchDeleteMutation.isPending}
                        className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-sm font-medium transition-colors"
                    >
                        {batchDeleteMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        批量删除 ({selectedIds.length})
                    </button>
                )}
             </div>
             <button 
                onClick={handleCreate}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors shadow-sm dark:bg-gray-900 dark:text-gray-300 dark:border dark:border-gray-800 dark:hover:bg-gray-800"
              >
                <Plus size={16} />
                新增投稿
              </button>
        </div>

      {papers?.map((sub: Paper) => (
        <SubmissionCard 
          key={sub.id} 
          submission={sub} 
          selected={selectedIds.includes(sub.id)}
          onSelect={() => handleSelectOne(sub.id)}
          onEdit={handleEdit}
        />
      ))}

      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          className="justify-center mt-6"
        />
      )}

      <Modal
        isOpen={isCreateModalOpen}
        onClose={closeModal}
        title={editingPaper ? "编辑投稿论文" : "新增投稿论文"}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">标题</label>
            <input {...register('title', { required: true })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
          </div>
          {!editingPaper && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">投稿日期</label>
              <input type="date" {...register('submissionDate', { required: true })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">作者角色</label>
            <select {...register('authorRole')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
              <option value="">选择角色...</option>
              <option value="FIRST">第一作者</option>
              <option value="CO_FIRST">共同一作</option>
              <option value="CORRESPONDING">通讯作者</option>
              <option value="ORDINARY">普通作者</option>
              <option value="FIRST_CORRESPONDING">第一作者/通讯作者</option>
              <option value="CO_FIRST_CORRESPONDING">共同一作/通讯作者</option>
            </select>
          </div>
           <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">目标期刊</label>
                <div className="mt-1 relative">
                    <input {...register('journal', { required: true })} className="block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm dark:text-gray-100 pr-8" />
                    <button
                      type="button"
                      onClick={openLetPubSearch}
                      title="在 LetPub 中搜索该期刊的 IF 和分区"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 dark:text-gray-300 hover:text-primary dark:hover:text-primary hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      <Search size={16} />
                    </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                 <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">中科院分区</label>
                    <select {...register('casQuartile')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                        <option value="">选择...</option>
                        <option value="1区">1区</option>
                        <option value="2区">2区</option>
                        <option value="3区">3区</option>
                        <option value="4区">4区</option>
                    </select>
                 </div>
                 <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">JCR 分区</label>
                    <select {...register('quartile')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                        <option value="">选择...</option>
                        <option value="Q1">Q1</option>
                        <option value="Q2">Q2</option>
                        <option value="Q3">Q3</option>
                        <option value="Q4">Q4</option>
                    </select>
                 </div>
              </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">中文期刊分类</label>
            <div className="flex flex-wrap gap-4">
              {CHINESE_CORES.map(core => (
                <label key={core.id} className="cursor-pointer">
                  <input
                    type="checkbox"
                    value={core.id}
                    {...register('chineseCore')}
                    className="sr-only peer"
                  />
                  <span className={clsx(
                    "inline-flex items-center px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors",
                    "peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:peer-focus-visible:ring-offset-gray-900",
                    selectedCores.includes(core.id) ? core.color : "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700"
                  )}>
                    {core.name}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="submit" className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700">
              {editingPaper ? '保存' : '创建'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
