import { useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Plus, Trash2, Loader2, Edit2, Calendar, Download } from 'lucide-react';
import { useForm } from 'react-hook-form';
import clsx from 'clsx';
import api from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

interface Project {
  id: number;
  code: string;
  name: string;
  category: 'HORIZONTAL' | 'VERTICAL';
  role: 'LEADER' | 'PARTICIPANT';
  totalFund?: number;
  usedFund?: number;
  source?: string;
  startDate?: string;
  endDate?: string;
  status: 'ACTIVE' | 'COMPLETED';
}

export default function Projects() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm();

  const { data: response, isLoading } = useQuery<{
    data: Project[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
    stats: { ALL: number; ACTIVE: number; COMPLETED: number };
  }>({
    queryKey: ['projects', page, statusFilter],
    queryFn: async () => {
      const res = await api.get(`/projects?page=${page}&limit=10&status=${statusFilter}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const projects = response?.data || [];
  const pagination = response?.pagination;
  const stats = response?.stats || { ALL: 0, ACTIVE: 0, COMPLETED: 0 };

  const createMutation = useMutation({
    mutationFn: (newProject: any) => {
      const totalFundValue = newProject.totalFund && newProject.totalFund.toString().trim() !== '' 
        ? parseFloat(newProject.totalFund) 
        : null;
      const usedFundValue = newProject.usedFund && newProject.usedFund.toString().trim() !== '' 
        ? parseFloat(newProject.usedFund) 
        : null;

      return api.post('/projects', {
        ...newProject,
        totalFund: totalFundValue,
        usedFund: usedFundValue,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsModalOpen(false);
      reset();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => {
      const totalFundValue = data.totalFund && data.totalFund.toString().trim() !== '' 
        ? parseFloat(data.totalFund) 
        : null;
      const usedFundValue = data.usedFund && data.usedFund.toString().trim() !== '' 
        ? parseFloat(data.usedFund) 
        : null;

      return api.put(`/projects/${id}`, {
        ...data,
        totalFund: totalFundValue,
        usedFund: usedFundValue,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsModalOpen(false);
      setEditingProject(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
      mutationFn: (id: number) => api.delete(`/projects/${id}`),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] })
  });

  const batchDeleteMutation = useMutation({
    mutationFn: (ids: number[]) => api.post('/projects/batch-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setSelectedIds([]);
    },
  });

  const onSubmit = (data: any) => {
    if (editingProject) {
      updateMutation.mutate({ id: editingProject.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setValue('name', project.name);
    setValue('code', project.code);
    setValue('category', project.category);
    setValue('role', project.role);
    setValue('totalFund', project.totalFund);
    setValue('usedFund', project.usedFund);
    setValue('source', project.source);
    setValue('startDate', project.startDate);
    setValue('endDate', project.endDate);
    setValue('status', project.status);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingProject(null);
    reset({
        name: '',
        code: '',
        source: '',
        category: 'VERTICAL',
        role: 'LEADER',
        totalFund: '',
        usedFund: '',
        startDate: '',
        endDate: '',
        status: 'ACTIVE'
    });
    setIsModalOpen(true);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(projects.map((p: Project) => p.id));
    } else {
      setSelectedIds([]);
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

  const handleExportCSV = async () => {
    try {
      // Fetch all projects for export
      const res = await api.get(`/projects?page=1&limit=1000&status=${statusFilter}`);
      const allProjects = res.data.data;

      if (allProjects.length === 0) {
        alert('没有可导出的数据');
        return;
      }

      const headers = ['项目名称', '项目编号', '类别', '角色', '项目来源', '总经费(万元)', '已用经费(万元)', '开始时间', '结束时间', '状态'];
      const rows = allProjects.map((p: Project) => [
        p.name,
        p.code || '-',
        p.category === 'VERTICAL' ? '纵向项目' : '横向项目',
        p.role === 'LEADER' ? '负责人' : '参与人',
        p.source || '-',
        p.totalFund || 0,
        p.usedFund || 0,
        p.startDate || '-',
        p.endDate || '-',
        p.status === 'ACTIVE' ? '进行中' : '已结项'
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row: any[]) => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      ].join('\n');

      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `科研项目_${new Date().toLocaleDateString()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Export failed:', error);
      alert('导出失败，请重试');
    }
  };

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-lg w-fit">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={clsx(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-all focus:outline-none",
              statusFilter === 'ALL' 
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm" 
                : "text-gray-500 dark:text-gray-300 bg-white dark:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
            )}
          >
            全部项目 ({stats.ALL})
          </button>
          <button
            onClick={() => setStatusFilter('ACTIVE')}
            className={clsx(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-all focus:outline-none",
              statusFilter === 'ACTIVE' 
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm" 
                : "text-gray-500 dark:text-gray-300 bg-white dark:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
            )}
          >
            进行中 ({stats.ACTIVE})
          </button>
          <button
            onClick={() => setStatusFilter('COMPLETED')}
            className={clsx(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-all focus:outline-none",
              statusFilter === 'COMPLETED' 
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm" 
                : "text-gray-500 dark:text-gray-300 bg-white dark:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
            )}
          >
            已结项 ({stats.COMPLETED})
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 transition-colors shadow-sm w-fit"
          >
            <Download size={16} />
            导出数据
          </button>
          <button 
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors shadow-sm w-fit dark:bg-gray-900 dark:text-gray-300 dark:border dark:border-gray-800 dark:hover:bg-gray-800"
          >
            <Plus size={16} />
            新增项目
          </button>
        </div>
      </div>

       <div className="flex justify-between items-center">
             <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                    <input 
                        type="checkbox"
                        className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary"
                        onChange={handleSelectAll}
                        checked={projects.length > 0 && selectedIds.length === projects.length}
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
        </div>

      <div className="grid gap-4">
        {projects?.map((project: Project) => (
          <div key={project.id} className={clsx(
            "p-6 rounded-xl border shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row items-center gap-6 relative group",
            project.status === 'COMPLETED' ? "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 opacity-75" : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
          )}>
            
            <div className={clsx("absolute top-6 left-2 flex items-center", selectedIds.includes(project.id) ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity")}>
                 <input 
                    type="checkbox"
                    className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4"
                    checked={selectedIds.includes(project.id)}
                    onChange={() => handleSelectOne(project.id)}
                 />
            </div>

            {/* Left: Project Info */}
            <div className="flex-1 min-w-0 w-full pl-6">
              <div className="flex items-baseline gap-3 mb-2">
                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 truncate">{project.name}</h3>
                {project.code && (
                  <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded text-xs font-mono border border-gray-200 dark:border-gray-700">
                    #{project.code}
                  </span>
                )}
              </div>
              
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className={clsx(
                  "px-2 py-0.5 rounded text-xs font-medium",
                  project.category === 'VERTICAL' 
                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30" 
                    : "bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 border border-orange-100 dark:border-orange-900/30"
                )}>
                  {project.category === 'VERTICAL' ? '纵向项目' : '横向项目'}
                </span>
                
                <span className={clsx(
                  "px-2 py-0.5 rounded text-xs font-medium",
                  project.role === 'LEADER' 
                    ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30" 
                    : "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30"
                )}>
                  {project.role === 'LEADER' ? '项目负责人' : '项目参与人'}
                </span>

                {project.source && (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 border border-purple-100 dark:border-purple-900/30">
                    {project.source}
                  </span>
                )}

                {project.startDate && project.endDate && (
                  <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 ml-1">
                    <Calendar size={14} className="text-gray-400 dark:text-gray-500" />
                    <span className="text-xs">{project.startDate} 至 {project.endDate}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Funding Info */}
            {project.totalFund !== null && project.totalFund !== undefined && (
              <div className="w-full md:w-80 shrink-0 flex flex-col gap-2">
                <div className="flex justify-between items-end mb-1">
                  <span className="text-sm text-gray-500 dark:text-gray-400">经费情况</span>
                  <div className="text-right">
                    <span className="text-lg font-bold text-gray-900 dark:text-gray-100">{project.usedFund?.toLocaleString() || 0} 万元</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500 ml-1">/ {project.totalFund.toLocaleString()} 万元</span>
                  </div>
                </div>
                <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    className={clsx(
                      "h-full rounded-full transition-all duration-500", 
                      ((project.usedFund || 0) / project.totalFund) > 0.9 ? "bg-orange-500" : "bg-primary"
                    )}
                    style={{ width: `${Math.min(100, ((project.usedFund || 0) / project.totalFund) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button 
                  onClick={() => handleEdit(project)}
                  className="p-2 text-gray-400 dark:text-gray-300 hover:text-primary dark:hover:text-gray-100 hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-colors"
                  title="编辑"
              >
                  <Edit2 size={18} />
              </button>
              <button 
                  onClick={() => handleDelete(project.id)}
                  className="p-2 text-gray-400 dark:text-gray-300 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 dark:bg-gray-800 rounded-lg transition-colors"
                  title="删除"
              >
                  <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
        />
      )}

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingProject ? "编辑项目" : "新增科研项目"}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">项目名称</label>
            <input {...register('name', { required: true })} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">项目编号 <span className="text-gray-400 dark:text-gray-500 font-normal text-xs ml-1">(选填)</span></label>
            <input {...register('code')} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">项目来源</label>
            <input {...register('source')} placeholder="例如：国家自然科学基金委员会" className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">类别</label>
                <select {...register('category', { required: true })} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary">
                    <option value="VERTICAL">纵向</option>
                    <option value="HORIZONTAL">横向</option>
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">角色</label>
                <select {...register('role', { required: true })} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary">
                    <option value="LEADER">负责人</option>
                    <option value="PARTICIPANT">参与人</option>
                </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
             <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">总经费 (万元) <span className="text-gray-400 dark:text-gray-500 font-normal text-xs ml-1">(选填)</span></label>
                <input type="number" step="0.01" {...register('totalFund')} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
             </div>
             <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">已使用 (万元) <span className="text-gray-400 dark:text-gray-500 font-normal text-xs ml-1">(选填)</span></label>
                <input type="number" step="0.01" {...register('usedFund')} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
             </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">开始时间</label>
                <input type="month" {...register('startDate')} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">结束时间</label>
                <input type="month" {...register('endDate')} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">项目状态</label>
            <select {...register('status', { required: true })} className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-md shadow-sm focus:ring-primary focus:border-primary">
                <option value="ACTIVE">进行中</option>
                <option value="COMPLETED">已结项</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="submit" className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700">
              {createMutation.isPending || updateMutation.isPending ? '提交中...' : (editingProject ? '保存修改' : '创建')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
