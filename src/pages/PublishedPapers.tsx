import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Download, ChevronDown, Filter, Plus, Trash2, Loader2, Edit2, User, ArrowUpDown, ArrowUp, ArrowDown, Search, Zap } from 'lucide-react';
import { useForm } from 'react-hook-form';
import clsx from 'clsx';
import api from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

interface Paper {
  id: number;
  title: string;
  authors: string;
  journal: string;
  publicationType?: 'JOURNAL' | 'CONFERENCE';
  quartile: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  casQuartile?: '1区' | '2区' | '3区' | '4区';
  authorRole?: 'FIRST' | 'CO_FIRST' | 'CORRESPONDING' | 'ORDINARY' | 'FIRST_CORRESPONDING' | 'CO_FIRST_CORRESPONDING';
  if: number;
  year: number;
  month?: number;
  chineseCore?: string;
}

const CHINESE_CORES = [
  { id: '北大核心', name: '北大核心', color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
  { id: '南大核心', name: '南大核心', color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' },
  { id: 'CSCD', name: 'CSCD', color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
  { id: 'CSSCI', name: 'CSSCI', color: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' },
];

const isChinese = (text: string) => /[\u4e00-\u9fa5]/.test(text);

const ChineseCoreBadge = ({ core }: { core: string }) => {
  const config = CHINESE_CORES.find(c => c.id === core) || CHINESE_CORES[0];
  return (
    <span className={clsx('px-1.5 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap', config.color)}>
      {core}
    </span>
  );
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

const renderAuthorRoleBadges = (role?: string, iconSize = 12) => {
  if (!role) return null;
  const roleKeys = ROLE_BADGE_MAP[role] || [];
  if (roleKeys.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {roleKeys.map((key) => (
        <span
          key={key}
          className={clsx(
            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset",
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
    <span className={clsx('px-2 py-0.5 rounded text-xs font-medium border whitespace-nowrap', colors[q] || colors.Q4)}>
      {type === 'cas' ? '中科院' : 'JCR'} {q}
    </span>
  );
};

export default function PublishedPapers() {
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isFetchingDoi, setIsFetchingDoi] = useState(false);
  const [doiInput, setDoiInput] = useState('');
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  
  // Column resizing state
  const getInitialColumnWidths = () => {
    const compact = {
      selection: 44,
      title: 260,
      journal: 140,
      role: 120,
      if: 90,
      jcr: 90,
      cas: 110,
      year: 80,
      actions: 90
    };
    const wide = {
      selection: 50,
      title: 360,
      journal: 160,
      role: 130,
      if: 110,
      jcr: 110,
      cas: 130,
      year: 90,
      actions: 100
    };
    if (typeof window === 'undefined') return wide;
    return window.innerWidth < 1400 ? compact : wide;
  };

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(getInitialColumnWidths);
  const resizingRef = useRef<{ field: string; startX: number; startWidth: number } | null>(null);

  const handleMouseDown = (field: string, e: React.MouseEvent) => {
    resizingRef.current = {
      field,
      startX: e.pageX,
      startWidth: columnWidths[field]
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!resizingRef.current) return;
    const { field, startX, startWidth } = resizingRef.current;
    const diff = e.pageX - startX;
    setColumnWidths(prev => ({
      ...prev,
      [field]: Math.max(50, startWidth + diff)
    }));
  };

  const handleMouseUp = () => {
    resizingRef.current = null;
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'default';
  };

  // Filtering states
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterQuartile, setFilterQuartile] = useState<string>('');
  const [filterCasQuartile, setFilterCasQuartile] = useState<string>('');
  const [filterRole, setFilterRole] = useState<string>('');
  const [filterPubType, setFilterPubType] = useState<string>('');
  
  // Sorting states
  const [sortField, setSortField] = useState<'if' | 'year' | 'quartile' | 'casQuartile' | 'publicationType' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const exportRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setIsExportOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExportCSV = async () => {
    try {
      // Fetch all papers matching current filters for export
      let query = `/papers?status=PUBLISHED&limit=1000`; // High limit for export
      if (filterYear) query += `&year=${filterYear}`;
      if (filterQuartile) query += `&quartile=${filterQuartile}`;
      if (filterCasQuartile) query += `&casQuartile=${filterCasQuartile}`;
      if (filterRole) query += `&authorRole=${filterRole}`;
      if (filterPubType) query += `&publicationType=${filterPubType}`;
      if (sortField) {
          query += `&sortBy=${sortField}&sortOrder=${sortDirection}`;
      }
      
      const res = await api.get(query);
      const allPapers = res.data.data;

      if (allPapers.length === 0) {
        alert('没有可导出的数据');
        return;
      }

      const headers = ['标题', '作者', '期刊/会议', '类型', '年份', '影响因子', '中科院分区', 'JCR分区', '作者角色', '中文核心'];
      const rows = allPapers.map((p: Paper) => [
        p.title,
        p.authors,
        p.journal,
        p.publicationType === 'JOURNAL' ? '期刊' : '会议',
        p.year,
        p.if || '-',
        p.casQuartile || '-',
        p.quartile || '-',
        AUTHOR_ROLES[p.authorRole as keyof typeof AUTHOR_ROLES] || '-',
        p.chineseCore || '-'
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row: any[]) => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      ].join('\n');

      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `已发表论文_${new Date().toLocaleDateString()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsExportOpen(false);
    } catch (error) {
      console.error('Export failed:', error);
      alert('导出失败，请重试');
    }
  };

  const handleExportBibTeX = async () => {
    try {
      // Fetch all papers matching current filters for export
      let query = `/papers?status=PUBLISHED&limit=1000`; 
      if (filterYear) query += `&year=${filterYear}`;
      if (filterQuartile) query += `&quartile=${filterQuartile}`;
      if (filterCasQuartile) query += `&casQuartile=${filterCasQuartile}`;
      if (filterRole) query += `&authorRole=${filterRole}`;
      if (filterPubType) query += `&publicationType=${filterPubType}`;
      if (sortField) {
          query += `&sortBy=${sortField}&sortOrder=${sortDirection}`;
      }
      
      const res = await api.get(query);
      const allPapers = res.data.data;

      if (allPapers.length === 0) {
        alert('没有可导出的数据');
        return;
      }

      const bibtex = allPapers.map((p: Paper) => {
        const id = p.authors.split(',')[0].split(' ')[0].toLowerCase() + p.year + p.title.split(' ')[0].toLowerCase();
        return `@article{${id},\n  title={${p.title}},\n  author={${p.authors}},\n  journal={${p.journal}},\n  year={${p.year}},\n  publisher={${p.journal}}\n}`;
      }).join('\n\n');

      const blob = new Blob([bibtex], { type: 'text/plain;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `papers_${new Date().toLocaleDateString()}.bib`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsExportOpen(false);
    } catch (error) {
      console.error('Export failed:', error);
      alert('导出失败，请重试');
    }
  };

  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue, getValues, watch } = useForm();
  const paperTitle = watch('title');
  const selectedCores = watch('chineseCore') || [];
  const isChineseTitle = isChinese(paperTitle || '');
  const publicationType = watch('publicationType');
  const isConference = publicationType === 'CONFERENCE';

  const { data: response, isLoading } = useQuery<{
    data: Paper[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }>({
    queryKey: ['papers', 'published', page, limit, filterYear, filterQuartile, filterCasQuartile, filterRole, filterPubType, sortField, sortDirection],
    queryFn: async () => {
      let query = `/papers?status=PUBLISHED&page=${page}&limit=${limit}`;
      if (filterYear) query += `&year=${filterYear}`;
      if (filterQuartile) query += `&quartile=${filterQuartile}`;
      if (filterCasQuartile) query += `&casQuartile=${filterCasQuartile}`;
      if (filterRole) query += `&authorRole=${filterRole}`;
      if (filterPubType) query += `&publicationType=${filterPubType}`;
      if (sortField) {
          query += `&sortBy=${sortField}&sortOrder=${sortDirection}`;
      }
      const res = await api.get(query);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const papers = response?.data || [];
  const pagination = response?.pagination;

  const createMutation = useMutation({
    mutationFn: (newPaper: any) => api.post('/papers', { ...newPaper, status: 'PUBLISHED' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setIsModalOpen(false);
      reset();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/papers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setIsModalOpen(false);
      setEditingPaper(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/papers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
    },
  });

  const batchDeleteMutation = useMutation({
    mutationFn: (ids: number[]) => api.post('/papers/batch-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] });
      setSelectedIds([]);
    },
  });

  const fetchPaperByDoi = async () => {
    if (!doiInput.trim()) return;
    
    setIsFetchingDoi(true);
    try {
      // Use Crossref API (No API key required)
      const cleanDoi = doiInput.trim().replace(/^https?:\/\/doi\.org\//, '');
      const response = await fetch(`https://api.crossref.org/works/${cleanDoi}`);
      
      if (!response.ok) throw new Error('DOI not found');
      
      const data = await response.json();
      const item = data.message;
      
      // Extract info
      const title = item.title?.[0] || '';
      const journal = item['container-title']?.[0] || '';
      const year = item.issued?.['date-parts']?.[0]?.[0] || new Date().getFullYear();
      const issn = item.ISSN?.[0] || '';
      
      // Format authors: Given Family (e.g., John Smith, San Zhang)
      const authors = item.author?.map((a: any) => {
        const family = a.family || '';
        const given = a.given || '';
        return `${given} ${family}`.trim();
      }).join(', ') || '';
      
      // Set form values
      setValue('title', title);
      setValue('authors', authors);
      setValue('journal', journal);
      setValue('year', year);
      
      // Optional: Set publication type based on type
      if (item.type === 'proceedings-article' || item.type === 'conference-paper') {
        setValue('publicationType', 'CONFERENCE');
      } else {
        setValue('publicationType', 'JOURNAL');
        
        // Try to fetch IF and Quartile info from our backend
        try {
          const lookupRes = await api.get(`/journals/lookup?name=${encodeURIComponent(journal)}&issn=${issn}`);
          if (lookupRes.data) {
            const j = lookupRes.data;
            if (j.impactFactor) setValue('if', j.impactFactor);
            if (j.jcrQuartile) setValue('quartile', j.jcrQuartile);
            if (j.casQuartile) setValue('casQuartile', j.casQuartile);

            if (j.source === 'openalex') {
              console.log('Journal info from OpenAlex, missing partitions');
            }
          }
        } catch (err) {
          console.warn('Journal info not found in local or external database');
        }
      }
      
    } catch (error) {
      console.error('Error fetching DOI:', error);
      alert('无法获取该 DOI 的信息，请检查 DOI 是否正确或尝试手动输入。');
    } finally {
      setIsFetchingDoi(false);
    }
  };

  const openLetPubSearch = () => {
    const journalName = getValues('journal');
    if (!journalName) {
      alert('请先输入期刊名称');
      return;
    }
    window.open(`https://www.letpub.com.cn/index.php?page=journalapp&view=search&searchname=${encodeURIComponent(journalName)}`, '_blank');
  };

  const onSubmit = (data: any) => {
    const payload = {
      ...data,
      year: parseInt(data.year),
      if: data.if ? parseFloat(data.if) : undefined,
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
    setDoiInput('');
    setValue('title', paper.title);
    setValue('authors', paper.authors);
    setValue('journal', paper.journal);
    setValue('publicationType', paper.publicationType);
    setValue('year', paper.year);
    setValue('quartile', paper.quartile);
    setValue('casQuartile', paper.casQuartile);
    setValue('authorRole', paper.authorRole);
    setValue('if', paper.if);
    setValue('chineseCore', paper.chineseCore ? paper.chineseCore.split(',') : []);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingPaper(null);
    setDoiInput('');
    reset();
    setIsModalOpen(true);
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

  const handleSort = (field: 'if' | 'year' | 'quartile' | 'casQuartile' | 'publicationType') => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <div className="relative" ref={exportRef}>
            <button 
              onClick={() => setIsExportOpen(!isExportOpen)}
              className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 transition-colors shadow-sm"
            >
              <Download size={16} />
              导出数据
              <ChevronDown size={14} />
            </button>
            {isExportOpen && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 z-20">
                <button 
                  onClick={handleExportCSV}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 flex items-center gap-2"
                >
                  导出 Excel (CSV)
                </button>
                <button 
                  onClick={handleExportBibTeX}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 flex items-center gap-2"
                >
                  导出 BibTeX
                </button>
              </div>
            )}
          </div>
          
          <div className="relative" ref={filterRef}>
            <button 
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium transition-colors shadow-sm",
                (filterYear || filterQuartile || filterCasQuartile || filterRole || filterPubType) 
                  ? "bg-primary/10 border-primary text-primary dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700" 
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
              )}
            >
              <Filter size={16} />
              筛选
              {(filterYear || filterQuartile || filterCasQuartile || filterRole || filterPubType) && (
                <span className="flex items-center justify-center w-5 h-5 text-xs bg-primary text-white rounded-full">
                  {[filterYear, filterQuartile, filterCasQuartile, filterRole, filterPubType].filter(Boolean).length}
                </span>
              )}
            </button>
            
            {isFilterOpen && (
              <div className="absolute top-full left-0 mt-1 w-72 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4 z-20 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">期刊/会议</label>
                  <select 
                    value={filterPubType}
                    onChange={(e) => setFilterPubType(e.target.value)}
                    className="block w-full px-3 py-1.5 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-md text-sm focus:ring-primary focus:border-primary"
                  >
                    <option value="">全部</option>
                    <option value="JOURNAL">期刊</option>
                    <option value="CONFERENCE">会议</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">年份</label>
                  <input 
                    type="number" 
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    className="block w-full px-3 py-1.5 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-md text-sm focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="例如: 2024"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">中科院分区</label>
                    <select 
                      value={filterCasQuartile}
                      onChange={(e) => setFilterCasQuartile(e.target.value)}
                      className="block w-full px-3 py-1.5 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-md text-sm focus:ring-primary focus:border-primary"
                    >
                      <option value="">全部</option>
                      <option value="1区">1区</option>
                      <option value="2区">2区</option>
                      <option value="3区">3区</option>
                      <option value="4区">4区</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">JCR分区</label>
                    <select 
                      value={filterQuartile}
                      onChange={(e) => setFilterQuartile(e.target.value)}
                      className="block w-full px-3 py-1.5 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-md text-sm focus:ring-primary focus:border-primary"
                    >
                      <option value="">全部</option>
                      <option value="Q1">Q1</option>
                      <option value="Q2">Q2</option>
                      <option value="Q3">Q3</option>
                      <option value="Q4">Q4</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">作者角色</label>
                  <select 
                    value={filterRole}
                    onChange={(e) => setFilterRole(e.target.value)}
                    className="block w-full px-3 py-1.5 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-md text-sm focus:ring-primary focus:border-primary"
                  >
                    <option value="">全部</option>
                    {Object.entries(AUTHOR_ROLES).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button 
                    onClick={() => {
                      setFilterYear('');
                      setFilterQuartile('');
                      setFilterCasQuartile('');
                      setFilterRole('');
                      setFilterPubType('');
                      setIsFilterOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100"
                  >
                    重置
                  </button>
                  <button 
                    onClick={() => setIsFilterOpen(false)}
                    className="px-3 py-1.5 bg-primary text-white rounded text-xs hover:bg-primary-dark dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
                  >
                    完成
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {selectedIds.length > 0 && (
            <button
              onClick={handleBatchDelete}
              disabled={batchDeleteMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg text-sm font-medium transition-colors"
            >
              {batchDeleteMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              批量删除 ({selectedIds.length})
            </button>
          )}
          <button 
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors shadow-sm dark:bg-gray-900 dark:text-gray-300 dark:border dark:border-gray-800 dark:hover:bg-gray-800"
          >
            <Plus size={16} />
            新增论文
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse" style={{ tableLayout: 'fixed' }}>
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 text-left">
                <th className="px-3 py-3 sm:px-6 sm:py-4 relative group" style={{ width: columnWidths.selection }}>
                  <input 
                    type="checkbox" 
                    className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4"
                    checked={selectedIds.length === papers.length && papers.length > 0}
                    onChange={handleSelectAll}
                  />
                  <div 
                    onMouseDown={(e) => handleMouseDown('selection', e)}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider relative group" style={{ width: columnWidths.title }}>
                  论文标题
                  <div 
                    onMouseDown={(e) => handleMouseDown('title', e)}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th 
                  className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors select-none relative group"
                  style={{ width: columnWidths.journal }}
                  onClick={() => handleSort('publicationType')}
                >
                  <div className="flex items-center gap-1">
                    期刊/会议
                    {sortField === 'publicationType' ? (
                      sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                    ) : (
                      <ArrowUpDown size={14} className="text-gray-300 dark:text-gray-600" />
                    )}
                  </div>
                  <div 
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown('journal', e); }}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider relative group" style={{ width: columnWidths.role }}>
                  作者角色
                  <div 
                    onMouseDown={(e) => handleMouseDown('role', e)}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th 
                  className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors select-none relative group"
                  style={{ width: columnWidths.if }}
                  onClick={() => handleSort('if')}
                >
                  <div className="flex items-center gap-1">
                    影响因子
                    {sortField === 'if' ? (
                      sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                    ) : (
                      <ArrowUpDown size={14} className="text-gray-300 dark:text-gray-600" />
                    )}
                  </div>
                  <div 
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown('if', e); }}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th 
                  className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors select-none whitespace-nowrap relative group"
                  style={{ width: columnWidths.cas }}
                  onClick={() => handleSort('casQuartile')}
                >
                  <div className="flex items-center gap-1">
                    中科院分区
                    {sortField === 'casQuartile' ? (
                      sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                    ) : (
                      <ArrowUpDown size={14} className="text-gray-300 dark:text-gray-600" />
                    )}
                  </div>
                  <div 
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown('cas', e); }}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th 
                  className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors select-none whitespace-nowrap relative group"
                  style={{ width: columnWidths.jcr }}
                  onClick={() => handleSort('quartile')}
                >
                  <div className="flex items-center gap-1">
                    JCR分区
                    {sortField === 'quartile' ? (
                      sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                    ) : (
                      <ArrowUpDown size={14} className="text-gray-300 dark:text-gray-600" />
                    )}
                  </div>
                  <div 
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown('jcr', e); }}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th 
                  className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors select-none relative group"
                  style={{ width: columnWidths.year }}
                  onClick={() => handleSort('year')}
                >
                  <div className="flex items-center gap-1">
                    年份
                    {sortField === 'year' ? (
                      sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                    ) : (
                      <ArrowUpDown size={14} className="text-gray-300 dark:text-gray-600" />
                    )}
                  </div>
                  <div 
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown('year', e); }}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
                <th className="px-3 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider relative group" style={{ width: columnWidths.actions }}>
                  操作
                  <div 
                    onMouseDown={(e) => handleMouseDown('actions', e)}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors"
                  />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {papers.map((paper: Paper) => (
                <tr key={paper.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    <input 
                      type="checkbox" 
                      className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-primary focus:ring-primary h-4 w-4"
                      checked={selectedIds.includes(paper.id)}
                      onChange={() => handleSelectOne(paper.id)}
                    />
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    <p className="font-medium text-gray-900 dark:text-gray-100 break-words whitespace-normal">{paper.title}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 break-words whitespace-normal">{paper.authors}</p>
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                    <div className="flex flex-col gap-1">
                      <span className="font-medium">{paper.journal}</span>
                      <div className="flex flex-wrap gap-1">
                        {paper.publicationType && (
                          <span className={clsx(
                            "text-[10px] px-2 py-0.5 rounded-full w-fit font-bold text-white shadow-sm",
                            paper.publicationType === 'JOURNAL' 
                              ? "bg-indigo-600 dark:bg-indigo-500"
                              : "bg-amber-500 dark:bg-amber-600"
                          )}>
                            {paper.publicationType === 'JOURNAL' ? '期刊' : '会议'}
                          </span>
                        )}
                        {paper.chineseCore && paper.chineseCore.split(',').map(core => (
                          <ChineseCoreBadge key={core} core={core} />
                        ))}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    {renderAuthorRoleBadges(paper.authorRole)}
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4 text-xs sm:text-sm font-medium text-gray-900 dark:text-gray-100">
                    {paper.if ? paper.if.toFixed(1) : <span className="text-gray-400 dark:text-gray-500 font-normal">-</span>}
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    {paper.casQuartile ? <QuartileBadge q={paper.casQuartile} type="cas" /> : <span className="text-gray-400 dark:text-gray-500">-</span>}
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    {paper.quartile ? <QuartileBadge q={paper.quartile} type="jcr" /> : <span className="text-gray-400 dark:text-gray-500">-</span>}
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                    {paper.year}
                  </td>
                  <td className="px-3 py-3 sm:px-6 sm:py-4">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleEdit(paper)}
                        className="text-gray-400 dark:text-gray-500 hover:text-primary dark:hover:text-primary-light transition-colors p-1 rounded dark:bg-gray-800 dark:hover:bg-gray-700"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(paper.id)}
                        className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1 rounded dark:bg-gray-800 dark:hover:bg-gray-700"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {pagination && (
          <div className="border-t border-gray-200 dark:border-gray-800 p-4 flex items-center justify-between">
            <div className="text-sm text-gray-500 dark:text-gray-400">
              共 {pagination.total} 条数据
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">每页显示</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-primary dark:text-gray-200"
                >
                  {[5, 10, 20, 50].map(v => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingPaper ? "编辑论文" : "新增论文"}
      >
        <div className="mb-6 p-4 bg-blue-50/50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
          <label className="block text-sm font-medium text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-2">
            <Zap size={14} className="text-blue-600 dark:text-blue-400" />
            通过 DOI 自动填充 (推荐)
          </label>
          <div className="flex gap-2">
            <input 
              type="text" 
              value={doiInput}
              onChange={(e) => setDoiInput(e.target.value)}
              placeholder="例如: 10.1038/s41586-021-03432-2" 
              className="flex-1 px-3 py-2 bg-white dark:bg-gray-900 border border-blue-200 dark:border-blue-900/30 rounded-md shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm outline-none dark:text-gray-200 dark:placeholder-gray-500"
            />
            <button 
              type="button"
              onClick={fetchPaperByDoi}
              disabled={isFetchingDoi || !doiInput.trim()}
              className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-medium transition-colors dark:bg-gray-800 dark:text-primary dark:border dark:border-primary/40 dark:hover:bg-gray-700"
            >
              {isFetchingDoi ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
              获取
            </button>
          </div>
          <p className="mt-2 text-[10px] text-blue-600/70 dark:text-blue-400/60">
            支持完整链接或 DOI 号，获取后可继续手动修改
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">论文标题</label>
            <input {...register('title', { required: true })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">作者列表 <span className="text-gray-400 dark:text-gray-500 font-normal">(选填)</span></label>
            <input {...register('authors')} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100" placeholder="Author A, Author B..." />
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
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">期刊/会议</label>
            <div className="mt-1 flex gap-2">
              <div className="relative flex-1">
                <input {...register('journal', { required: true })} className="block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary pr-8 dark:text-gray-100" placeholder="名称" />
                <button
                  type="button"
                  onClick={openLetPubSearch}
                  title="在 LetPub 中搜索该期刊的 IF 和分区"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 dark:text-gray-300 hover:text-primary dark:hover:text-primary hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <Search size={16} />
                </button>
              </div>
              <select {...register('publicationType')} className="block w-24 px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                <option value="JOURNAL">期刊</option>
                <option value="CONFERENCE">会议</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">年份</label>
              <input 
                type="number" 
                {...register('year', { required: true, valueAsNumber: true })} 
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none dark:text-gray-100" 
                placeholder="年"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                影响因子 (IF) {(!isChineseTitle && !isConference) && <span className="text-red-500">*</span>}
              </label>
              <input 
                type="number" 
                step="0.1" 
                {...register('if', { required: (!isChineseTitle && !isConference) })} 
                onInput={(e) => {
                  const val = e.currentTarget.value;
                  if (val.includes('.') && val.split('.')[1].length > 1) {
                    e.currentTarget.value = val.substring(0, val.indexOf('.') + 2);
                  }
                }}
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none dark:text-gray-100" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                中科院分区 {(!isChineseTitle && !isConference) && <span className="text-red-500">*</span>}
              </label>
              <select {...register('casQuartile', { required: (!isChineseTitle && !isConference) })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                <option value="">选择...</option>
                <option value="1区">1区</option>
                <option value="2区">2区</option>
                <option value="3区">3区</option>
                <option value="4区">4区</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                JCR 分区 {(!isChineseTitle && !isConference) && <span className="text-red-500">*</span>}
              </label>
              <select {...register('quartile', { required: (!isChineseTitle && !isConference) })} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:ring-primary focus:border-primary dark:text-gray-100">
                <option value="">选择...</option>
                <option value="Q1">Q1</option>
                <option value="Q2">Q2</option>
                <option value="Q3">Q3</option>
                <option value="Q4">Q4</option>
              </select>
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
            <button type="submit" className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700">
              {createMutation.isPending || updateMutation.isPending ? '提交中...' : (editingPaper ? '保存修改' : '创建')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
