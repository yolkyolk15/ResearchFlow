import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, Loader2, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import clsx from 'clsx';
import api from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

// Strict Mode Droppable fix for React 18
export const StrictModeDroppable = ({ children, ...props }: any) => {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const animation = requestAnimationFrame(() => setEnabled(true));
    return () => {
      cancelAnimationFrame(animation);
      setEnabled(false);
    };
  }, []);
  if (!enabled) {
    return null;
  }
  return <Droppable {...props}>{children}</Droppable>;
};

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
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset",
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

const PRIORITY_MAP = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

const PRIORITY_COLORS: any = {
  HIGH: 'bg-red-500 text-white',
  MEDIUM: 'bg-yellow-500 text-white',
  LOW: 'bg-green-500 text-white'
};

const COLUMNS = [
  { id: 'data', title: '数据处理' },
  { id: 'drafting', title: '初稿撰写' },
  { id: 'polishing', title: '润色修改' },
  { id: 'selecting', title: '期刊选择' },
];

interface Paper {
  id: number;
  title: string;
  column: string | null;
  authorRole?: 'FIRST' | 'CO_FIRST' | 'CORRESPONDING' | 'ORDINARY' | 'FIRST_CORRESPONDING' | 'CO_FIRST_CORRESPONDING';
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';
  updatedAt?: string;
}

type FormData = {
  title: string;
  authorRole?: string;
  priority?: string;
};

export default function InPreparation() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [targetColumn, setTargetColumn] = useState<string>('data');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<FormData>();

  const { data: response, isLoading } = useQuery({
    queryKey: ['papers', 'in_preparation', page],
    queryFn: async () => {
      const res = await api.get(`/papers?status=IN_PREPARATION&page=${page}&limit=12`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const papers = useMemo(() => response?.data || [], [response?.data]);
  const pagination = response?.pagination;

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/papers/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] }),
    onError: (error: any) => {
      console.error('Update failed:', error);
      alert('保存失败，请重试');
    }
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.post('/papers', {
        ...data,
        status: 'IN_PREPARATION',
        column: targetColumn
    }),
    onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['papers'] });
        setIsModalOpen(false);
        setEditingPaper(null);
        reset();
    },
    onError: (error: any) => {
      console.error('Create failed:', error);
      alert('创建失败，请检查必填项或重试');
    }
  });

  const deleteMutation = useMutation({
      mutationFn: (id: number) => api.delete(`/papers/${id}`),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['papers'] })
  });

  const batchDeleteMutation = useMutation({
    mutationFn: (ids: number[]) => api.post('/papers/batch-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setSelectedIds([]);
    },
  });

  const columns = useMemo(() => {
    if (!papers) return COLUMNS.map(c => ({ ...c, tasks: [] }));
    
    const priorityOrder: Record<string, number> = {
      'HIGH': 3,
      'MEDIUM': 2,
      'LOW': 1
    };

    return COLUMNS.map(col => {
      const tasks = papers
        .filter((p: Paper) => (p.column || 'data') === col.id)
        .sort((a: Paper, b: Paper) => {
          const priorityA = priorityOrder[a.priority || ''] || 0;
          const priorityB = priorityOrder[b.priority || ''] || 0;
          return priorityB - priorityA; // Descending: High to Low
        });
        
      return {
        ...col,
        tasks
      };
    });
  }, [papers]);

  const moveTask = (paperId: number, targetCol: string) => {
      updateMutation.mutate({
          id: paperId,
          data: { column: targetCol }
      });
  };

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const paperId = parseInt(draggableId);
    const targetCol = destination.droppableId;

    if (source.droppableId !== destination.droppableId) {
      moveTask(paperId, targetCol);
    }
  };

  const handleSelectOne = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  const handleDelete = (id: number) => {
    if (window.confirm('你确定删除吗？删除后不可恢复')) {
      deleteMutation.mutate(id);
    }
  };

  const handleBatchDelete = () => {
    if (window.confirm('你确定删除吗？删除后不可恢复')) {
      batchDeleteMutation.mutate(selectedIds);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingPaper(null);
    reset();
  };

  const handleCreate = (columnId: string) => {
    setTargetColumn(columnId);
    setEditingPaper(null);
    reset();
    setIsModalOpen(true);
  };

  const handleEdit = (paper: Paper) => {
    setEditingPaper(paper);
    setValue('title', paper.title);
    setValue('authorRole', paper.authorRole);
    setValue('priority', paper.priority || '');
    setIsModalOpen(true);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日更新`;
  };

  const onSubmit = (data: FormData) => {
    const payload = {
      ...data,
      authors: 'Me', // Provide default value to pass backend validation
      journal: '', 
      priority: data.priority || null, // Send null if empty to unset in DB
    };
    if (editingPaper) {
      updateMutation.mutate(
        { id: editingPaper.id, data: payload },
        {
          onSuccess: () => {
            setIsModalOpen(false);
            setEditingPaper(null);
            reset();
          },
        }
      );
      return;
    }

    createMutation.mutate(payload);
  };

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="flex flex-col min-h-full">
      {selectedIds.length > 0 && (
          <div className="flex justify-end mb-4">
              <button
                  onClick={handleBatchDelete}
                  disabled={batchDeleteMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-sm font-medium transition-colors"
              >
                  {batchDeleteMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  批量删除 ({selectedIds.length})
              </button>
          </div>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-6 overflow-x-auto pb-4">
          {columns.map(col => (
            <div key={col.id} className="min-w-[300px] flex-1 flex flex-col">
              <div className="p-4 flex justify-between items-center sticky top-0 bg-white dark:bg-gray-900 z-10 mb-4 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
                <h3 className="font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  {col.title}
                  <span className="bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-full text-xs">{col.tasks.length}</span>
                </h3>
                <button
                  onClick={() => handleCreate(col.id)}
                  className="p-1.5 text-gray-400 hover:text-primary hover:bg-gray-50 dark:text-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-colors"
                  title="增加任务"
                >
                  <Plus size={18} />
                </button>
              </div>
              
              <StrictModeDroppable droppableId={col.id}>
                {(provided: any) => (
                  <div 
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="flex-1 p-1 space-y-4 min-h-[150px]"
                  >
                    {col.tasks.map((task: Paper, index: number) => (
                      <Draggable key={task.id} draggableId={task.id.toString()} index={index}>
                        {(provided, snapshot) => (
                          <div 
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={clsx(
                              "bg-white dark:bg-gray-900 p-4 rounded-xl border transition-shadow duration-200 group relative pl-10",
                              snapshot.isDragging ? "shadow-xl ring-2 ring-primary/20 border-primary scale-[1.02] z-50" : "shadow-sm border-gray-100 dark:border-gray-800 hover:shadow-md"
                            )}
                          >
                            {/* Checkbox */}
                            <div className={clsx(
                                "absolute top-4 left-3 flex items-center transition-opacity duration-200",
                                selectedIds.includes(task.id) ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            )}>
                                <input 
                                    type="checkbox"
                                    className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                    checked={selectedIds.includes(task.id)}
                                    onChange={(e) => {
                                      e.stopPropagation();
                                      handleSelectOne(task.id);
                                    }}
                                />
                            </div>

                            {/* Actions */}
                            <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-100 dark:border-gray-700 p-0.5 z-20">
                                <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEdit(task);
                                    }}
                                    className="text-gray-400 dark:text-gray-500 hover:text-primary dark:hover:text-gray-300 transition-colors p-1 rounded dark:bg-gray-800 dark:hover:bg-gray-700"
                                    title="编辑"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(task.id);
                                  }} 
                                  className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 p-1 rounded dark:bg-gray-800 dark:hover:bg-gray-700" 
                                  title="删除"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>

                            <div className="flex flex-col gap-2 mb-2 pr-12">
                              <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 break-words leading-relaxed">{task.title}</h4>
                            </div>
                            <div className="flex items-center justify-between mt-4">
                              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                                {renderAuthorRoleBadges(task.authorRole)}
                                {task.priority && (
                                  <span className={clsx(
                                    "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shadow-sm",
                                    PRIORITY_COLORS[task.priority]
                                  )}>
                                    {PRIORITY_MAP[task.priority as keyof typeof PRIORITY_MAP]}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-400 dark:text-gray-500 italic">
                                {formatDate(task.updatedAt)}
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </StrictModeDroppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          className="justify-center mt-6"
        />
      )}

      <Modal isOpen={isModalOpen} onClose={closeModal} title={editingPaper ? "修改论文" : "新增论文"}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">标题</label>
                  <input {...register('title', { required: true })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100" />
              </div>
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
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">优先级 (可选)</label>
                <select {...register('priority')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                  <option value="">不设置</option>
                  <option value="HIGH">高</option>
                  <option value="MEDIUM">中</option>
                  <option value="LOW">低</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-60 transition-colors dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
                >
                  {createMutation.isPending || updateMutation.isPending ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      保存中
                    </span>
                  ) : (
                    editingPaper ? '保存' : '创建'
                  )}
                </button>
            </div>
          </form>
      </Modal>
    </div>
  );
}
