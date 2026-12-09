import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  User,
  FileText,
  Search,
  Tag,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import api from '../../lib/axios'
import { getApiErrorMessage } from '../../lib/errors'
import RichTextEditor, {
  type EditorImageOption
} from '../../components/RichTextEditor'
import ImageUploader, {
  type UploadedImageResult
} from '../../components/ImageUploader'

import type {
  ArticleData,
  ArticleDoc,
  ArticleImage,
  ArticleCategoryDoc,
  ArticlePayload
} from '../../types/article'

// ── Tabs ───────────────────────────────────────────────────────────────
type TabType = 'basic' | 'content' | 'images' | 'seo'

// ── Helpers ────────────────────────────────────────────────────────────
const s = (v: unknown): string =>
  typeof v === 'string' ? v : v == null ? '' : String(v)

// ค่าเริ่มต้นของ array ระดับ data ที่ backend/ต้นทางคาดหวัง (ส่งไปทุกครั้ง)
const makeDefaultExtraArrays = () => ({
  project: [] as unknown[],
  files: [] as unknown[],
  province: [] as unknown[],
  neighbor: [] as unknown[],
  recommend: [{}, {}, {}, {}] as unknown[]
})

// Slugify a title → alias. Keeps Thai chars, collapses whitespace to hyphens.
function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\s/\\]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// epoch seconds → yyyy-mm-dd (for <input type=date>)
function epochToDateInput(epochSec: number): string {
  if (!epochSec) return ''
  const d = new Date(epochSec * 1000)
  if (isNaN(d.getTime())) return ''
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// yyyy-mm-dd → epoch seconds
function dateInputToEpoch(value: string): number {
  if (!value) return 0
  const d = new Date(value + 'T00:00:00')
  if (isNaN(d.getTime())) return 0
  return Math.floor(d.getTime() / 1000)
}

// epoch seconds → YYYYMMDD (รูปแบบ image_path_id)
function epochToPathId(epochSec: number): string {
  const d = new Date((epochSec || Math.floor(Date.now() / 1000)) * 1000)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}${mm}${dd}`
}

// ดึงเลขวันที่ (YYYYMMDD) จาก URL รูปบน CDN เช่น .../b21/article/20261208/main/...
function pathIdFromUrl(url: string): string {
  const m = url.match(/\/article\/(\d{8})\//)
  return m ? m[1] : ''
}

// ── Small field components ─────────────────────────────────────────────
function Field({
  label,
  value,
  onChange,
  placeholder,
  required
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
}) {
  return (
    <div>
      <label className='block text-sm font-medium text-slate-700 mb-1.5'>
        {label}
        {required && <span className='text-red-500 ml-0.5'>*</span>}
      </label>
      <input
        type='text'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm placeholder:text-slate-400'
      />
    </div>
  )
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  mono
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  mono?: boolean
}) {
  return (
    <div>
      <label className='block text-sm font-medium text-slate-700 mb-1.5'>
        {label}
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm placeholder:text-slate-400 ${mono ? 'font-mono' : ''}`}
      />
    </div>
  )
}

// รูปภาพ: preview + 3 ช่อง (url / thumbnail / title)
function ImageInputs({
  img,
  onChange
}: {
  img: ArticleImage
  onChange: (key: keyof ArticleImage, value: string) => void
}) {
  return (
    <div className='flex gap-4 items-start'>
      <div className='w-24 h-20 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center'>
        {s(img.thumbnail) || s(img.url) ? (
          <img
            src={s(img.thumbnail) || s(img.url)}
            alt=''
            className='w-full h-full object-cover'
          />
        ) : (
          <ImageIcon className='w-6 h-6 text-slate-300' />
        )}
      </div>
      <div className='flex-1 space-y-2'>
        <input
          type='text'
          value={s(img.url)}
          onChange={(e) => onChange('url', e.target.value)}
          placeholder='URL รูปภาพ (full size)'
          className='w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm'
        />
        <input
          type='text'
          value={s(img.thumbnail)}
          onChange={(e) => onChange('thumbnail', e.target.value)}
          placeholder='URL thumbnail (ถ้าว่างจะใช้ URL หลัก)'
          className='w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm'
        />
        <input
          type='text'
          value={s(img.title)}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder='คำอธิบายรูป (title/alt)'
          className='w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm'
        />
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────
export default function CreateArticle() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>() // keyId when editing
  const isEdit = Boolean(id)

  const [activeTab, setActiveTab] = useState<TabType>('basic')
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The _id needed for the update endpoint (set after loading in edit mode)
  const [docId, setDocId] = useState<string>('')

  // ── Form state ───────────────────────────────────────────────────────
  const [title, setTitle] = useState('')
  const [alias, setAlias] = useState('')
  const [aliasTouched, setAliasTouched] = useState(false)
  const [language, setLanguage] = useState<'th' | 'en'>('th')
  const [status, setStatus] = useState<0 | 1>(1)
  const [dateInput, setDateInput] = useState(
    epochToDateInput(Math.floor(Date.now() / 1000))
  )
  const [dataSource, setDataSource] = useState('')
  const [body, setBody] = useState('')
  const [aliasTh, setAliasTh] = useState('')
  const [aliasEn, setAliasEn] = useState('')
  const [metaKeywords, setMetaKeywords] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [mainImage, setMainImage] = useState<ArticleImage>({
    url: '',
    thumbnail: '',
    title: ''
  })
  const [contentImages, setContentImages] = useState<ArticleImage[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  // array ระดับ data (project/files/province/neighbor/recommend) — ไม่มี UI แก้
  // คงค่าเดิมเมื่อแก้ไข, ใช้ default เมื่อสร้างใหม่
  const [extraArrays, setExtraArrays] = useState(makeDefaultExtraArrays)

  // Category options
  const [categories, setCategories] = useState<ArticleCategoryDoc[]>([])

  // Auto-fill alias from title until the user edits alias manually
  useEffect(() => {
    if (!aliasTouched) setAlias(slugify(title))
  }, [title, aliasTouched])

  // ── Load categories ──────────────────────────────────────────────────
  useEffect(() => {
    let active = true
    api
      .get('/article-category/list', { params: { limit: 500 } })
      .then(({ data: res }) => {
        if (!active) return
        setCategories(Array.isArray(res?.data) ? res.data : [])
      })
      .catch((err) => console.error('Failed to load categories:', err))
    return () => {
      active = false
    }
  }, [])

  // ── Load article for edit ────────────────────────────────────────────
  const loadArticle = useCallback(async () => {
    if (!id) return
    setIsLoading(true)
    setError(null)
    try {
      const { data: res } = await api.get(`/article/id/${id}`)
      const doc: ArticleDoc = res?.data || {}
      const d: ArticleData = doc.data || {}
      setDocId(doc._id || '')
      setTitle(s(d.title))
      setAlias(s(d.alias))
      setAliasTouched(true) // keep stored alias; don't overwrite from title
      setLanguage(d.language === 'en' ? 'en' : 'th')
      setStatus(d.status === 0 ? 0 : 1)
      setDateInput(epochToDateInput(Number(d.date_article) || 0))
      setDataSource(s(d.data_source))
      setBody(s(d.body))
      setAliasTh(s(d.url?.alias_th))
      setAliasEn(s(d.url?.alias_en))
      setMetaKeywords(s(d.metatag?.keywords))
      setMetaDescription(s(d.metatag?.description))
      // แยกรูปตามลำดับ: รูปแรก = main, ที่เหลือ = content
      const imgs: ArticleImage[] = Array.isArray(d.images) ? d.images : []
      const [main, ...content] = imgs
      setMainImage(
        main
          ? {
              url: s(main.url),
              thumbnail: s(main.thumbnail),
              title: s(main.title)
            }
          : { url: '', thumbnail: '', title: '' }
      )
      setContentImages(
        content.map((im) => ({
          url: s(im.url),
          thumbnail: s(im.thumbnail),
          title: s(im.title)
        }))
      )
      setSelectedCategoryIds(
        Array.isArray(d.category)
          ? d.category.map((c) => s(c?.id)).filter(Boolean)
          : []
      )
      // คงค่า array เดิมไว้ถ้ามี ไม่งั้นใช้ default
      const def = makeDefaultExtraArrays()
      setExtraArrays({
        project: Array.isArray(d.project) ? d.project : def.project,
        files: Array.isArray(d.files) ? d.files : def.files,
        province: Array.isArray(d.province) ? d.province : def.province,
        neighbor: Array.isArray(d.neighbor) ? d.neighbor : def.neighbor,
        recommend: Array.isArray(d.recommend) ? d.recommend : def.recommend
      })
    } catch (err) {
      console.error('Failed to load article:', err)
      setError(getApiErrorMessage(err, 'ไม่สามารถโหลดข้อมูลบทความได้'))
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (isEdit) loadArticle()
  }, [isEdit, loadArticle])

  // ── SEO auto-generate ────────────────────────────────────────────────
  const generateMeta = () => {
    const t = title.trim()
    if (!t) {
      alert('กรุณากรอกชื่อบทความก่อน')
      return
    }
    const catTitles = categories
      .filter((c) => selectedCategoryIds.includes(s(c.id)))
      .map((c) => s(c.title_th) || s(c.title_en))
      .filter(Boolean)
    const keywords = [t, ...catTitles, 'บทความ', 'Baania'].filter(Boolean)
    setMetaKeywords(Array.from(new Set(keywords)).join(', '))
    setMetaDescription(
      `${t}${catTitles.length ? ` - ${catTitles.join(', ')}` : ''}`.slice(
        0,
        160
      )
    )
  }

  // ── Main image ───────────────────────────────────────────────────────
  const updateMainImage = (key: keyof ArticleImage, value: string) =>
    setMainImage((prev) => ({ ...prev, [key]: value }))

  const handleMainUploaded = (imgs: UploadedImageResult[]) => {
    const u = imgs[0]
    if (!u) return
    setMainImage((prev) => ({
      url: u.url,
      thumbnail: u.url,
      title: prev.title || u.title
    }))
  }

  // ── Content images ───────────────────────────────────────────────────
  const addContentImage = () =>
    setContentImages((prev) => [...prev, { url: '', thumbnail: '', title: '' }])
  const updateContentImage = (
    idx: number,
    key: keyof ArticleImage,
    value: string
  ) =>
    setContentImages((prev) =>
      prev.map((img, i) => (i === idx ? { ...img, [key]: value } : img))
    )
  const removeContentImage = (idx: number) =>
    setContentImages((prev) => prev.filter((_, i) => i !== idx))

  const handleContentUploaded = (imgs: UploadedImageResult[]) =>
    setContentImages((prev) => [
      ...prev,
      ...imgs.map((u) => ({ url: u.url, thumbnail: u.url, title: u.title }))
    ])

  // รูปทั้งหมด (main + content) ที่มี URL — ใช้เป็นตัวเลือกแทรกในเนื้อหา (ไม่ซ้ำ)
  const editorImages: EditorImageOption[] = useMemo(() => {
    const seen = new Set<string>()
    const out: EditorImageOption[] = []
    for (const im of [mainImage, ...contentImages]) {
      const url = s(im.url).trim()
      if (!url || seen.has(url)) continue
      seen.add(url)
      out.push({
        url,
        thumbnail: s(im.thumbnail).trim() || url,
        title: s(im.title).trim()
      })
    }
    return out
  }, [mainImage, contentImages])

  // ── Category toggle ──────────────────────────────────────────────────
  const toggleCategory = (catId: string) =>
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    )

  // ── Build payload ────────────────────────────────────────────────────
  const buildPayload = (): ArticlePayload => {
    // ยกหมวดหมู่ที่เลือกมาทั้งก้อน (object เต็มตามที่ API ส่งมา)
    const category = categories.filter((c) =>
      selectedCategoryIds.includes(s(c.id))
    )

    // รวมรูปตามลำดับ: รูปแรก = main (ปก/แสดงในรายการ) ที่เหลือ = content
    const cleanImages: ArticleImage[] = []
    if (s(mainImage.url).trim() || s(mainImage.thumbnail).trim()) {
      cleanImages.push({
        url: s(mainImage.url).trim(),
        thumbnail: s(mainImage.thumbnail).trim() || s(mainImage.url).trim(),
        title: s(mainImage.title).trim()
      })
    }
    contentImages
      .filter((img) => s(img.url).trim() || s(img.thumbnail).trim())
      .forEach((img) =>
        cleanImages.push({
          url: s(img.url).trim(),
          thumbnail: s(img.thumbnail).trim() || s(img.url).trim(),
          title: s(img.title).trim()
        })
      )

    const dateArticleSec =
      dateInputToEpoch(dateInput) || Math.floor(Date.now() / 1000)

    // image_path_id = เลขวันที่ของโฟลเดอร์รูปจริงบน CDN (ดึงจาก URL รูป)
    // ถ้าไม่มีรูปที่มี path รูปแบบนี้ ใช้วันที่ของบทความแทน
    const imagePathId =
      pathIdFromUrl(s(mainImage.url)) ||
      contentImages.map((im) => pathIdFromUrl(s(im.url))).find(Boolean) ||
      epochToPathId(dateArticleSec)

    const data: ArticleData = {
      title: title.trim(),
      alias: alias.trim() || slugify(title),
      language,
      status,
      body,
      data_source: dataSource.trim(),
      date_article: dateArticleSec,
      url: {
        alias_th: aliasTh.trim() || slugify(title),
        alias_en: aliasEn.trim()
      },
      metatag: {
        keywords: metaKeywords.trim(),
        description: metaDescription.trim()
      },
      category,
      images: cleanImages,
      project: extraArrays.project,
      files: extraArrays.files,
      province: extraArrays.province,
      neighbor: extraArrays.neighbor,
      recommend: extraArrays.recommend
    }

    return { data, action_type: 'edit', image_path_id: imagePathId }
  }

  // ── Submit ───────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!title.trim()) {
      alert('กรุณากรอกชื่อบทความ (title)')
      setActiveTab('basic')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      const payload = buildPayload()
      if (isEdit) {
        if (!docId) throw new Error('ไม่พบรหัสเอกสาร (_id) สำหรับการแก้ไข')
        await api.put(`/article/update/${docId}`, payload)
      } else {
        await api.post('/article/add', payload)
      }
      navigate('/articles')
    } catch (err) {
      console.error('Failed to save article:', err)
      const msg = getApiErrorMessage(err, 'บันทึกไม่สำเร็จ')
      setError(msg)
      alert(msg)
    } finally {
      setIsSaving(false)
    }
  }

  // ── Tab navigation ───────────────────────────────────────────────────
  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'basic', label: 'ข้อมูลพื้นฐาน', icon: <User className='w-4 h-4' /> },
    { id: 'images', label: 'รูปภาพ', icon: <ImageIcon className='w-4 h-4' /> },
    { id: 'content', label: 'เนื้อหา', icon: <FileText className='w-4 h-4' /> },
    { id: 'seo', label: 'SEO / Metatag', icon: <Search className='w-4 h-4' /> }
  ]
  const currentIndex = tabs.findIndex((t) => t.id === activeTab)
  const isLastTab = currentIndex === tabs.length - 1
  const nextTab = () => {
    if (currentIndex < tabs.length - 1) setActiveTab(tabs[currentIndex + 1].id)
  }
  const prevTab = () => {
    if (currentIndex > 0) setActiveTab(tabs[currentIndex - 1].id)
  }

  // ── Loading ──────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className='flex flex-col items-center justify-center py-32 gap-4'>
        <Loader2 className='w-10 h-10 text-blue-600 animate-spin' />
        <p className='text-slate-500 text-sm'>กำลังโหลดข้อมูลบทความ...</p>
      </div>
    )
  }

  // ── Render ───────────────────────────────────────────────────────────
  return (
    <div className='space-y-6 max-w-4xl mx-auto'>
      {/* Header */}
      <div className='flex items-center gap-3'>
        <button
          onClick={() => navigate('/articles')}
          className='p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all cursor-pointer'
        >
          <ArrowLeft className='w-5 h-5' />
        </button>
        <div>
          <h1 className='text-2xl font-bold text-slate-900 tracking-tight'>
            {isEdit ? 'แก้ไขบทความ' : 'สร้างบทความใหม่'}
          </h1>
          <p className='text-slate-500 text-sm mt-0.5'>
            กรอกข้อมูลบทความแล้วกดบันทึก
          </p>
        </div>
      </div>

      {error && (
        <div className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700'>
          {error}
        </div>
      )}

      {/* Tab bar */}
      <div className='bg-white rounded-xl shadow-sm border border-slate-200 p-2 flex flex-wrap gap-1 overflow-x-auto'>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium whitespace-nowrap ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div className='bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden'>
        <div className='p-6 sm:p-8 min-h-[460px] space-y-6'>
          {/* ── ข้อมูลพื้นฐาน ── */}
          {activeTab === 'basic' && (
            <div className='space-y-6'>
              <div className='space-y-4'>
                <Field
                  label='ชื่อบทความ (Title)'
                  value={title}
                  onChange={setTitle}
                  placeholder='เช่น 10 ทำเลน่าลงทุนปี 2568'
                  required
                />
                <Field
                  label='Alias (slug)'
                  value={alias}
                  onChange={(v) => {
                    setAliasTouched(true)
                    setAlias(v)
                  }}
                  placeholder='สร้างอัตโนมัติจากชื่อบทความ'
                />
                <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                  <div>
                    <label className='block text-sm font-medium text-slate-700 mb-1.5'>
                      ภาษา
                    </label>
                    <select
                      value={language}
                      onChange={(e) =>
                        setLanguage(e.target.value as 'th' | 'en')
                      }
                      className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm'
                    >
                      <option value='th'>ไทย (th)</option>
                      <option value='en'>อังกฤษ (en)</option>
                    </select>
                  </div>
                  <div>
                    <label className='block text-sm font-medium text-slate-700 mb-1.5'>
                      สถานะ
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(Number(e.target.value) === 0 ? 0 : 1)
                      }
                      className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm'
                    >
                      <option value={1}>ออนไลน์</option>
                      <option value={0}>ออฟไลน์</option>
                    </select>
                  </div>
                  <div>
                    <label className='block text-sm font-medium text-slate-700 mb-1.5'>
                      วันที่บทความ
                    </label>
                    <input
                      type='date'
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm'
                    />
                  </div>
                </div>
                <Field
                  label='แหล่งที่มา (Data Source)'
                  value={dataSource}
                  onChange={setDataSource}
                  placeholder='เช่น ทีมงาน Baania'
                />
              </div>

              {/* หมวดหมู่ */}
              <div className='pt-2 border-t border-slate-100'>
                <h3 className='flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3'>
                  <Tag className='w-4 h-4 text-slate-400' /> หมวดหมู่
                </h3>
                {categories.length === 0 ? (
                  <p className='text-sm text-slate-400'>
                    ยังไม่มีหมวดหมู่ให้เลือก
                  </p>
                ) : (
                  <div className='flex flex-wrap gap-2'>
                    {categories.map((c) => {
                      const cid = s(c.id)
                      const active = selectedCategoryIds.includes(cid)
                      return (
                        <button
                          key={c._id || cid}
                          type='button'
                          onClick={() => toggleCategory(cid)}
                          className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600'
                          }`}
                        >
                          {s(c.title_th) || s(c.title_en) || cid}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── เนื้อหา ── */}
          {activeTab === 'content' && (
            <div>
              <label className='block text-sm font-medium text-slate-700 mb-1.5'>
                เนื้อหาบทความ
              </label>
              <RichTextEditor
                value={body}
                onChange={setBody}
                placeholder='เริ่มเขียนเนื้อหาบทความ… ใช้แถบเครื่องมือด้านบนเพื่อจัดรูปแบบ'
                imageOptions={editorImages}
                uploadType='article_content'
                onImagesUploaded={handleContentUploaded}
              />
              <p className='mt-2 text-xs text-slate-400'>
                จัดรูปแบบด้วยแถบเครื่องมือ (ตัวหนา หัวข้อ รายการ ลิงก์ รูปภาพ
                ฯลฯ) ระบบจะบันทึกเป็น HTML อัตโนมัติ
              </p>
            </div>
          )}

          {/* ── รูปภาพ ── */}
          {activeTab === 'images' && (
            <div className='space-y-8'>
              {/* รูปหลัก (main) */}
              <div className='space-y-3'>
                <div>
                  <h3 className='flex items-center gap-2 text-sm font-semibold text-slate-800'>
                    <ImageIcon className='w-4 h-4 text-blue-500' /> รูปหลัก
                    (main)
                  </h3>
                  <p className='text-xs text-slate-400 mt-0.5'>
                    รูปปก/รูปหลักของบทความ ใช้แสดงในรายการและเป็นภาพตัวอย่าง
                    (โฟลเดอร์ <span className='font-mono'>/main/</span> บน CDN)
                  </p>
                </div>
                <ImageUploader
                  type='article_main'
                  onUploaded={handleMainUploaded}
                  hint='อัปโหลดรูปหลัก 1 รูป (.png .jpg .jpeg .webp ≤5MB)'
                />
                <div className='rounded-xl border border-slate-200 p-4 bg-slate-50/40'>
                  <ImageInputs img={mainImage} onChange={updateMainImage} />
                </div>
              </div>

              {/* รูปในเนื้อหา (content) */}
              <div className='space-y-3 pt-2 border-t border-slate-100'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <h3 className='flex items-center gap-2 text-sm font-semibold text-slate-800'>
                      <ImageIcon className='w-4 h-4 text-slate-400' />{' '}
                      รูปในเนื้อหา (content)
                    </h3>
                    <p className='text-xs text-slate-400 mt-0.5'>
                      รูปประกอบที่ใช้ภายในเนื้อหาบทความ (โฟลเดอร์{' '}
                      <span className='font-mono'>/content/</span> บน CDN)
                    </p>
                  </div>
                  <button
                    type='button'
                    onClick={addContentImage}
                    className='shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-all cursor-pointer'
                  >
                    <Plus className='w-4 h-4' /> เพิ่ม URL เอง
                  </button>
                </div>
                <ImageUploader
                  type='article_content'
                  multiple
                  onUploaded={handleContentUploaded}
                  hint='อัปโหลดได้หลายไฟล์พร้อมกัน (.png .jpg .jpeg .webp ≤5MB ต่อไฟล์)'
                />
                {contentImages.length === 0 ? (
                  <div className='flex flex-col items-center gap-2 py-8 text-slate-400'>
                    <ImageIcon className='w-8 h-8' />
                    <p className='text-sm'>ยังไม่มีรูปในเนื้อหา</p>
                  </div>
                ) : (
                  <div className='space-y-4'>
                    {contentImages.map((img, idx) => (
                      <div
                        key={idx}
                        className='rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/40'
                      >
                        <div className='flex items-center justify-between'>
                          <span className='text-xs font-semibold text-slate-500'>
                            รูปที่ {idx + 1}
                          </span>
                          <button
                            type='button'
                            onClick={() => removeContentImage(idx)}
                            className='p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer'
                          >
                            <Trash2 className='w-4 h-4' />
                          </button>
                        </div>
                        <ImageInputs
                          img={img}
                          onChange={(key, value) =>
                            updateContentImage(idx, key, value)
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── SEO ── */}
          {activeTab === 'seo' && (
            <div className='space-y-4'>
              <div className='flex items-center justify-between'>
                <h3 className='text-sm font-semibold text-slate-800'>
                  SEO / Metatag
                </h3>
                <button
                  type='button'
                  onClick={generateMeta}
                  className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-sm text-blue-700 hover:bg-blue-100 transition-all cursor-pointer'
                >
                  <Sparkles className='w-4 h-4' /> สร้างอัตโนมัติ
                </button>
              </div>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <Field
                  label='URL Alias (TH)'
                  value={aliasTh}
                  onChange={setAliasTh}
                />
                <Field
                  label='URL Alias (EN)'
                  value={aliasEn}
                  onChange={setAliasEn}
                />
              </div>
              <TextArea
                label='Meta Keywords'
                value={metaKeywords}
                onChange={setMetaKeywords}
                placeholder='คั่นด้วยเครื่องหมายจุลภาค (,)'
                rows={2}
              />
              <TextArea
                label='Meta Description'
                value={metaDescription}
                onChange={setMetaDescription}
                placeholder='คำอธิบายสำหรับผลการค้นหา (ไม่เกิน 160 ตัวอักษร)'
                rows={3}
              />
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className='px-6 py-5 bg-slate-50 border-t border-slate-200 flex justify-between items-center rounded-b-2xl'>
          <button
            onClick={prevTab}
            disabled={currentIndex === 0}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold transition-all ${currentIndex === 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-white hover:shadow-sm'}`}
          >
            <ChevronLeft className='w-5 h-5' /> ย้อนกลับ
          </button>

          <div className='flex items-center gap-3'>
            <button
              onClick={handleSubmit}
              disabled={isSaving}
              className='flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-wait'
            >
              {isSaving ? (
                <Loader2 className='w-5 h-5 animate-spin' />
              ) : (
                <Save className='w-5 h-5' />
              )}
              {isSaving
                ? 'กำลังบันทึก...'
                : isEdit
                  ? 'บันทึกการแก้ไข'
                  : 'สร้างบทความ'}
            </button>

            {!isLastTab && (
              <button
                onClick={nextTab}
                className='flex items-center gap-2 bg-slate-800 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-slate-900 shadow-sm transition-all active:scale-95'
              >
                ถัดไป <ChevronRight className='w-5 h-5' />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
