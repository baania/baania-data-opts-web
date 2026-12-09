import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  Image as ImageIcon,
  X,
  Loader2,
  RefreshCw,
  ArrowUpDown
} from 'lucide-react'
import api from '../../lib/axios'
import { getApiErrorMessage } from '../../lib/errors'

import type { PaginationMeta } from '../../types/common'
import type { ArticleDoc, ArticleListRow } from '../../types/article'

// ── Constants ──────────────────────────────────────────────────────────
const ITEMS_PER_PAGE = 20

// ── Helpers ────────────────────────────────────────────────────────────
function mapApiToRow(item: ArticleDoc): ArticleListRow {
  const d = item.data || {}
  const imgs = Array.isArray(d.images) ? d.images : []
  // รูปแรก = รูปหลัก (main) ใช้เป็น thumbnail ในรายการ
  const firstImg = imgs[0]
  return {
    id: item._id || '',
    keyId: item.keyId || item._id || '',
    title: d.title || '-',
    language: d.language || 'th',
    status: typeof d.status === 'number' ? d.status : d.status ? 1 : 0,
    image: firstImg?.thumbnail || firstImg?.url || '',
    dateArticle: typeof d.date_article === 'number' ? d.date_article : 0
  }
}

function formatDate(epochSec: number): string {
  if (!epochSec) return '-'
  try {
    return new Date(epochSec * 1000).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  } catch {
    return '-'
  }
}

// สถานะการเผยแพร่ — toggle: status 0 = ออฟไลน์, 1 = ออนไลน์
function PublishToggle({
  status,
  pending,
  onToggle
}: {
  status: number
  pending: boolean
  onToggle: () => void
}) {
  const isOnline = status !== 0
  return (
    <button
      type='button'
      disabled={pending}
      onClick={onToggle}
      title={isOnline ? 'คลิกเพื่อปิด (ออฟไลน์)' : 'คลิกเพื่อเปิด (ออนไลน์)'}
      className='inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait'
    >
      <span
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
          isOnline ? 'bg-emerald-500' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
            isOnline ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </span>
      <span
        className={`text-xs font-medium ${
          isOnline ? 'text-emerald-700' : 'text-slate-500'
        }`}
      >
        {pending ? 'กำลังบันทึก...' : isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
      </span>
    </button>
  )
}

// ── Main Component ─────────────────────────────────────────────────────
export default function ListArticle() {
  const navigate = useNavigate()

  const [articles, setArticles] = useState<ArticleListRow[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Query params
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'created' | 'updated' | 'date'>(
    'created'
  )
  const [currentPage, setCurrentPage] = useState(1)

  // ค้นหาเมื่อกดปุ่ม/Enter เท่านั้น (ไม่ auto search)
  const handleSearchSubmit = () => {
    setCurrentPage(1)
    setSearchQuery(searchInput.trim())
  }

  const fetchArticles = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        sortBy,
        order: 'desc'
      }
      if (searchQuery.trim()) params.search = searchQuery.trim()

      const { data: res } = await api.get('/article/list', { params })

      const list: ArticleDoc[] = res.data || []
      setArticles(list.map(mapApiToRow))
      setPagination(
        res.pagination || {
          page: currentPage,
          limit: ITEMS_PER_PAGE,
          total: list.length,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false
        }
      )
    } catch (err) {
      console.error('Failed to fetch articles:', err)
      setError(getApiErrorMessage(err, 'ไม่สามารถโหลดข้อมูลได้'))
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, searchQuery, sortBy])

  useEffect(() => {
    fetchArticles()
  }, [fetchArticles])

  const handleDelete = async (row: ArticleListRow) => {
    if (!confirm(`คุณต้องการลบบทความ "${row.title}" ใช่หรือไม่?`)) return
    try {
      await api.delete(`/article/delete/${row.id}`)
      fetchArticles()
    } catch (err) {
      alert(getApiErrorMessage(err, 'ลบไม่สำเร็จ'))
    }
  }

  const handleToggleStatus = async (row: ArticleListRow) => {
    const next: 0 | 1 = row.status === 0 ? 1 : 0
    const label = next === 1 ? 'ออนไลน์' : 'ออฟไลน์'
    if (
      !confirm(
        `ต้องการเปลี่ยนสถานะบทความ "${row.title}" เป็น ${label} ใช่หรือไม่?`
      )
    )
      return

    setTogglingId(row.id)
    try {
      await api.patch(`/article/status/${row.id}`, { status: next })
      setArticles((prev) =>
        prev.map((a) => (a.id === row.id ? { ...a, status: next } : a))
      )
    } catch (err) {
      alert(getApiErrorMessage(err, 'เปลี่ยนสถานะไม่สำเร็จ'))
    } finally {
      setTogglingId(null)
    }
  }

  // ── Pagination helpers ───────────────────────────────────────────────
  const { page, totalPages, total, hasNextPage, hasPrevPage } = pagination
  const startItem = total === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1
  const endItem = Math.min(page * ITEMS_PER_PAGE, total)

  const maxButtons = 5
  const pageNumbers: number[] = []
  if (totalPages <= maxButtons) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i)
  } else {
    let start = Math.max(1, page - Math.floor(maxButtons / 2))
    const end = Math.min(totalPages, start + maxButtons - 1)
    if (end - start < maxButtons - 1) start = Math.max(1, end - maxButtons + 1)
    for (let i = start; i <= end; i++) pageNumbers.push(i)
  }

  // ── Loading state ────────────────────────────────────────────────────
  if (isLoading && articles.length === 0) {
    return (
      <div className='flex flex-col items-center justify-center py-32 gap-4'>
        <Loader2 className='w-10 h-10 text-blue-600 animate-spin' />
        <p className='text-slate-500 text-sm'>กำลังโหลดข้อมูลบทความ...</p>
      </div>
    )
  }

  if (error && articles.length === 0) {
    return (
      <div className='flex flex-col items-center justify-center py-32 gap-4'>
        <div className='w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center'>
          <X className='w-8 h-8 text-red-400' />
        </div>
        <p className='text-slate-700 font-medium'>เกิดข้อผิดพลาด</p>
        <p className='text-slate-500 text-sm'>{error}</p>
        <button
          onClick={fetchArticles}
          className='mt-2 inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer'
        >
          <RefreshCw className='w-4 h-4' /> ลองใหม่
        </button>
      </div>
    )
  }

  // ── Render ───────────────────────────────────────────────────────────
  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div>
          <h1 className='text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight'>
            รายการบทความ
          </h1>
          <p className='text-slate-500 mt-1 text-sm'>
            จัดการข้อมูลบทความทั้งหมด ({total.toLocaleString()} บทความ)
          </p>
        </div>
        <div className='flex gap-2'>
          <button
            onClick={fetchArticles}
            disabled={isLoading}
            className='inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition-all cursor-pointer disabled:opacity-50'
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
            />{' '}
            รีเฟรช
          </button>
          <button
            onClick={() => navigate('/create-article')}
            className='inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 transition-all active:scale-[0.97] cursor-pointer'
          >
            <Plus className='w-4 h-4' /> สร้างบทความใหม่
          </button>
        </div>
      </div>

      {/* Search & Sort */}
      <div className='bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4'>
        <div className='flex flex-col sm:flex-row gap-3'>
          <div className='relative flex-1'>
            <Search className='absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
            <input
              type='text'
              placeholder='ค้นหาชื่อบทความ...'
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearchSubmit()
              }}
              className='w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm placeholder:text-slate-400'
            />
            {searchInput && (
              <button
                onClick={() => {
                  setSearchInput('')
                  setSearchQuery('')
                  setCurrentPage(1)
                }}
                className='absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors'
              >
                <X className='w-3.5 h-3.5' />
              </button>
            )}
          </div>
          <button
            onClick={handleSearchSubmit}
            className='inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-semibold hover:bg-slate-900 transition-all active:scale-[0.97] cursor-pointer'
          >
            <Search className='w-4 h-4' /> ค้นหา
          </button>
          <div className='relative'>
            <ArrowUpDown className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none' />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'created' | 'updated' | 'date')
                setCurrentPage(1)
              }}
              title='เรียงลำดับ'
              className="h-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-600 bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2020%2020%22%3E%3Cpath%20stroke%3D%22%236b7280%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m6%208%204%204%204-4%22%2F%3E%3C%2Fsvg%3E')] bg-[length:1.25rem_1.25rem] bg-[right_0.5rem_center] bg-no-repeat"
            >
              <option value='created'>สร้างล่าสุด</option>
              <option value='updated'>อัปเดตล่าสุด</option>
              <option value='date'>วันที่บทความล่าสุด</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className='bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden relative'>
        {isLoading && articles.length > 0 && (
          <div className='absolute inset-0 bg-white/60 backdrop-blur-[1px] z-10 flex items-center justify-center'>
            <Loader2 className='w-8 h-8 text-blue-600 animate-spin' />
          </div>
        )}

        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead>
              <tr className='border-b border-slate-100'>
                <th className='text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  รูปภาพ
                </th>
                <th className='text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  ชื่อบทความ
                </th>
                <th className='text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  ภาษา
                </th>
                <th className='text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  วันที่บทความ
                </th>
                <th className='text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  สถานะ
                </th>
                <th className='text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-4'>
                  จัดการ
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-slate-50'>
              {articles.length === 0 ? (
                <tr>
                  <td colSpan={6} className='text-center py-16'>
                    <div className='flex flex-col items-center gap-3'>
                      <div className='w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center'>
                        <Newspaper className='w-8 h-8 text-slate-300' />
                      </div>
                      <p className='text-slate-500 font-medium'>ไม่พบบทความ</p>
                      <p className='text-slate-400 text-sm mt-1'>
                        ลองเปลี่ยนคำค้นหา หรือสร้างบทความใหม่
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                articles.map((row) => (
                  <tr
                    key={row.id}
                    className='group hover:bg-blue-50/30 transition-colors duration-150'
                  >
                    <td className='px-6 py-3'>
                      <div className='w-16 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/60 shadow-sm group-hover:shadow-md transition-shadow'>
                        {row.image ? (
                          <img
                            src={row.image}
                            alt={row.title}
                            className='w-full h-full object-cover'
                            loading='lazy'
                          />
                        ) : (
                          <div className='w-full h-full flex items-center justify-center'>
                            <ImageIcon className='w-5 h-5 text-slate-300' />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className='px-6 py-3 max-w-md'>
                      <p className='text-sm font-semibold text-slate-800 group-hover:text-blue-700 transition-colors line-clamp-2'>
                        {row.title}
                      </p>
                    </td>
                    <td className='px-6 py-3'>
                      <span className='inline-flex items-center px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-mono font-semibold uppercase'>
                        {row.language}
                      </span>
                    </td>
                    <td className='px-6 py-3'>
                      <span className='text-sm text-slate-600'>
                        {formatDate(row.dateArticle)}
                      </span>
                    </td>
                    <td className='px-6 py-3'>
                      <PublishToggle
                        status={row.status}
                        pending={togglingId === row.id}
                        onToggle={() => handleToggleStatus(row)}
                      />
                    </td>
                    <td className='px-6 py-3'>
                      <div className='flex items-center justify-center gap-1'>
                        <button
                          title='แก้ไข'
                          onClick={() => navigate(`/edit-article/${row.keyId}`)}
                          className='p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-all cursor-pointer'
                        >
                          <Pencil className='w-4 h-4' />
                        </button>
                        <button
                          title='ลบ'
                          onClick={() => handleDelete(row)}
                          className='p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer'
                        >
                          <Trash2 className='w-4 h-4' />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className='flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50'>
            <p className='text-xs text-slate-500'>
              แสดง{' '}
              <span className='font-semibold text-slate-700'>
                {startItem.toLocaleString()}
              </span>{' '}
              –{' '}
              <span className='font-semibold text-slate-700'>
                {endItem.toLocaleString()}
              </span>{' '}
              จาก{' '}
              <span className='font-semibold text-slate-700'>
                {total.toLocaleString()}
              </span>{' '}
              บทความ
            </p>
            <div className='flex items-center gap-1'>
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={!hasPrevPage}
                className='p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-white hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer'
              >
                <ChevronLeft className='w-4 h-4' />
              </button>
              {pageNumbers[0] > 1 && (
                <>
                  <button
                    onClick={() => setCurrentPage(1)}
                    className='w-9 h-9 rounded-lg text-sm font-medium text-slate-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 transition-all cursor-pointer'
                  >
                    1
                  </button>
                  {pageNumbers[0] > 2 && (
                    <span className='text-slate-400 text-sm px-1'>…</span>
                  )}
                </>
              )}
              {pageNumbers.map((p) => (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-all cursor-pointer ${p === page ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'text-slate-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200'}`}
                >
                  {p}
                </button>
              ))}
              {pageNumbers[pageNumbers.length - 1] < totalPages && (
                <>
                  {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                    <span className='text-slate-400 text-sm px-1'>…</span>
                  )}
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    className='w-9 h-9 rounded-lg text-sm font-medium text-slate-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 transition-all cursor-pointer'
                  >
                    {totalPages}
                  </button>
                </>
              )}
              <button
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={!hasNextPage}
                className='p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-white hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer'
              >
                <ChevronRight className='w-4 h-4' />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
