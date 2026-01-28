import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Loader2, ExternalLink, FileText, ChevronRight } from 'lucide-react';
import { useForm } from 'react-hook-form';
import clsx from 'clsx';
import api from '../api/client';
import Modal from '../components/Modal';

interface JournalSelection {
  id: number;
  paperTitle: string;
  journalName: string;
  jcrQuartile?: string;
  casQuartile?: string;
  impactFactor?: number;
  isOA: 'YES' | 'NO' | 'OPTIONAL';
}

const OA_LABELS = {
  YES: { label: '是', color: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800' },
  NO: { label: '否', color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400 border-gray-200 dark:border-gray-700' },
  OPTIONAL: { label: '可选', color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
};

export default function Tools() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<JournalSelection | null>(null);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<Partial<JournalSelection>>();

  const { data: selections = [], isLoading } = useQuery({
    queryKey: ['journal-selections'],
    queryFn: async () => {
      const { data } = await api.get('/journal-selections');
      return data as JournalSelection[];
    },
  });

  // Group selections by paper title
  const groupedSelections = useMemo(() => {
    const groups: Record<string, JournalSelection[]> = {};
    selections.forEach((item) => {
      if (!groups[item.paperTitle]) {
        groups[item.paperTitle] = [];
      }
      groups[item.paperTitle].push(item);
    });
    return Object.entries(groups).sort((a, b) => b[1][0].id - a[1][0].id);
  }, [selections]);

  const mutation = useMutation({
    mutationFn: async (data: Partial<JournalSelection>) => {
      if (editingItem) {
        return api.put(`/journal-selections/${editingItem.id}`, data);
      }
      return api.post('/journal-selections', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-selections'] });
      setIsModalOpen(false);
      reset();
      setEditingItem(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/journal-selections/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-selections'] });
    },
  });

  const onSubmit = (data: any) => {
    mutation.mutate({
      ...data,
      impactFactor: data.impactFactor ? parseFloat(data.impactFactor) : null,
    });
  };

  const handleEdit = (item: JournalSelection) => {
    setEditingItem(item);
    setValue('paperTitle', item.paperTitle);
    setValue('journalName', item.journalName);
    setValue('jcrQuartile', item.jcrQuartile);
    setValue('casQuartile', item.casQuartile);
    setValue('impactFactor', item.impactFactor);
    setValue('isOA', item.isOA);
    setIsModalOpen(true);
  };

  const handleAddMore = (paperTitle: string) => {
    setEditingItem(null);
    reset({ paperTitle, isOA: 'NO' });
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/30 dark:bg-gray-800/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 dark:bg-primary/20 rounded-lg flex items-center justify-center text-primary dark:text-primary-light">
              <ExternalLink size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">目标期刊待选清单</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">记录和对比待投稿论文的目标期刊，方便讨论</p>
            </div>
          </div>
          <button
            onClick={() => {
              setEditingItem(null);
              reset({ isOA: 'NO' });
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors shadow-sm dark:bg-gray-900 dark:text-gray-300 dark:border dark:border-gray-800 dark:hover:bg-gray-800"
          >
            <Plus size={16} />
            新增论文
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">目标期刊 / 分区 / IF</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">JCR分区</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">中科院分区</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">影响因子</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">是否OA</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-primary" />
                  </td>
                </tr>
              ) : groupedSelections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 dark:text-gray-500 text-sm">
                    暂无待选期刊，点击右上角添加
                  </td>
                </tr>
              ) : (
                groupedSelections.map(([paperTitle, journals]) => (
                  <React.Fragment key={paperTitle}>
                    {/* Paper Title Header Row */}
                    <tr className="bg-gray-50/30 dark:bg-gray-800/30">
                      <td colSpan={6} className="px-6 py-3">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2 flex-1">
                            <FileText size={16} className="text-primary dark:text-primary-light shrink-0" />
                            <span className="text-sm font-bold text-gray-900 dark:text-gray-100 break-words leading-snug">{paperTitle}</span>

                          </div>
                          <button 
                            onClick={() => handleAddMore(paperTitle)}
                            className="text-[10px] font-bold text-primary dark:text-primary-light hover:text-primary-dark dark:hover:text-primary flex items-center gap-1 uppercase tracking-wider whitespace-nowrap shrink-0 px-2 py-1 rounded hover:bg-primary/5 transition-colors"
                          >
                            <Plus size={10} />
                            添加备选期刊
                          </button>
                        </div>
                      </td>
                    </tr>
                    {/* Journal Rows */}
                    {journals.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors group">
                        <td className="px-6 py-4 pl-12">
                          <div className="flex items-center gap-2">
                            <ChevronRight size={14} className="text-gray-300 dark:text-gray-600" />
                            <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">{item.journalName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          {item.jcrQuartile ? (
                            <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30 rounded text-xs font-bold">
                              {item.jcrQuartile}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {item.casQuartile ? (
                            <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30 rounded text-xs font-bold">
                              {item.casQuartile}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="px-6 py-4 text-center text-sm text-gray-600 dark:text-gray-400 font-mono">
                          {item.impactFactor ? item.impactFactor.toFixed(1) : '-'}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={clsx('px-2 py-0.5 rounded text-[10px] font-bold border', OA_LABELS[item.isOA].color)}>
                            {OA_LABELS[item.isOA].label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-primary dark:hover:text-primary hover:bg-primary/5 dark:hover:bg-gray-700 rounded dark:bg-gray-800"
                              title="编辑"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm('确定要删除这条记录吗？')) {
                                  deleteMutation.mutate(item.id);
                                }
                              }}
                              className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded dark:bg-gray-800"
                              title="删除"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "编辑目标期刊" : "添加目标期刊"}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">论文题目</label>
            <input
              {...register('paperTitle', { required: true })}
              className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm dark:text-gray-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">目标期刊</label>
            <input
              {...register('journalName', { required: true })}
              className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm dark:text-gray-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">JCR分区</label>
              <select
                {...register('jcrQuartile')}
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm dark:text-gray-100"
              >
                <option value="">请选择...</option>
                <option value="Q1">Q1</option>
                <option value="Q2">Q2</option>
                <option value="Q3">Q3</option>
                <option value="Q4">Q4</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">中科院分区</label>
              <select
                {...register('casQuartile')}
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm dark:text-gray-100"
              >
                <option value="">请选择...</option>
                <option value="1区">1区</option>
                <option value="2区">2区</option>
                <option value="3区">3区</option>
                <option value="4区">4区</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">影响因子 (IF)</label>
              <input
                type="number"
                step="0.1"
                {...register('impactFactor')}
                onInput={(e) => {
                  const val = e.currentTarget.value;
                  if (val.includes('.') && val.split('.')[1].length > 1) {
                    e.currentTarget.value = val.substring(0, val.indexOf('.') + 2);
                  }
                }}
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none dark:text-gray-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">是否OA开放</label>
              <select
                {...register('isOA', { required: true })}
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary text-sm dark:text-gray-100"
              >
                <option value="YES">是 (Yes)</option>
                <option value="NO">否 (No)</option>
                <option value="OPTIONAL">可选 (Optional)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-2 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors shadow-sm flex items-center gap-2 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
            >
              {mutation.isPending && <Loader2 size={16} className="animate-spin" />}
              {editingItem ? '保存修改' : '确认添加'}
            </button>
          </div>
        </form>
      </Modal>

      <div className="flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-500">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-primary/40 animate-pulse" />
          <span className="text-sm font-medium tracking-wide">更多工具持续开发中</span>
        </div>
        <p className="text-xs opacity-70">如果您有任何建议或需求，欢迎反馈</p>
      </div>
    </div>
  );
}
